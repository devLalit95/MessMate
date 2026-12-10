import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: GuestMeal },
  { default: GuestMealConfig },
  { default: Attendance },
  { default: Bill },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/guest-meals/model.js'),
  import('../src/modules/guest-meals/config.model.js'),
  import('../src/modules/attendance/model.js'),
  import('../src/modules/payments/bill.model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_GUEST_MEAL_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_guest_meal_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Guest Meal User',
    email: `guest-${Date.now()}-${Math.random()}@example.test`,
    passwordHash: await bcrypt.hash(password, 4),
    role: 'resident',
    status: 'ACTIVE',
    residentProfile: {
      monthlyRent: mongoose.Types.Decimal128.fromString('5000.00'),
    },
    ...overrides,
  });
}

function cookieFrom(response) {
  const cookie = response.headers['set-cookie']?.find((value) =>
    value.startsWith('messmate_access='),
  );
  return cookie?.split(';', 1)[0];
}

async function login(email) {
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([
    User.init(),
    RefreshSession.init(),
    GuestMeal.init(),
    GuestMealConfig.init(),
    Attendance.init(),
    Bill.init(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    GuestMeal.deleteMany({}),
    GuestMealConfig.deleteMany({}),
    Attendance.deleteMany({}),
    Bill.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('guest meal management APIs', () => {
  it('allows residents to submit, view, and cancel pending requests and prevents duplicates', async () => {
    const admin = await createUser({
      email: 'guest-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'guest-resident@example.test',
      fullName: 'Guest Resident',
    });
    const otherResident = await createUser({
      email: 'guest-other@example.test',
      fullName: 'Other Resident',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));
    const otherCookie = cookieFrom(await login(otherResident.email));

    const configured = await request(app)
      .put('/api/v1/guest-meals/config')
      .set('Cookie', adminCookie)
      .send({
        breakfastRate: '45.00',
        lunchRate: '80.50',
        dinnerRate: '90.00',
      });
    expect(configured.status).toBe(200);
    expect(configured.body.data.config).toMatchObject({
      breakfastRate: '45.00',
      lunchRate: '80.50',
      dinnerRate: '90.00',
    });

    const submitted = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-18',
        mealType: 'lunch',
        guestCount: 2,
        notes: 'Parents visiting for lunch',
      });
    expect(submitted.status).toBe(201);
    expect(submitted.body.data.guestMeal).toMatchObject({
      date: '2026-12-18',
      mealType: 'lunch',
      guestCount: 2,
      status: 'PENDING',
      unitRate: '80.50',
      totalCharge: '161.00',
    });

    const duplicate = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-18',
        mealType: 'lunch',
        guestCount: 1,
      });
    expect(duplicate.status).toBe(409);

    const otherList = await request(app)
      .get('/api/v1/guest-meals/me')
      .set('Cookie', otherCookie);
    expect(otherList.status).toBe(200);
    expect(otherList.body.data.guestMeals).toHaveLength(0);

    const forbiddenCancel = await request(app)
      .patch(`/api/v1/guest-meals/${submitted.body.data.guestMeal.id}/cancel`)
      .set('Cookie', otherCookie);
    expect(forbiddenCancel.status).toBe(404);

    const cancelled = await request(app)
      .patch(`/api/v1/guest-meals/${submitted.body.data.guestMeal.id}/cancel`)
      .set('Cookie', residentCookie);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.guestMeal.status).toBe('CANCELLED');

    const resubmitted = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-18',
        mealType: 'lunch',
        guestCount: 3,
      });
    expect(resubmitted.status).toBe(201);
    expect(resubmitted.body.data.guestMeal.totalCharge).toBe('241.50');

    expect(await Attendance.countDocuments({})).toBe(0);
  });

  it('supports admin approval/rejection, locked historical charges, daily counts, reports, and billing integration', async () => {
    const admin = await createUser({
      email: 'guest-billing-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'guest-billing-resident@example.test',
      fullName: 'Billing Guest Resident',
      residentProfile: {
        monthlyRent: mongoose.Types.Decimal128.fromString('5000.00'),
      },
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));

    await request(app)
      .put('/api/v1/guest-meals/config')
      .set('Cookie', adminCookie)
      .send({
        breakfastRate: '40.00',
        lunchRate: '75.00',
        dinnerRate: '85.00',
      });

    const lunchReq = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-10',
        mealType: 'lunch',
        guestCount: 2,
      });
    const dinnerReq = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-10',
        mealType: 'dinner',
        guestCount: 1,
      });
    const breakfastReq = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-11',
        mealType: 'breakfast',
        guestCount: 2,
      });

    const approvedLunch = await request(app)
      .patch(`/api/v1/guest-meals/${lunchReq.body.data.guestMeal.id}/approve`)
      .set('Cookie', adminCookie);
    expect(approvedLunch.status).toBe(200);
    expect(approvedLunch.body.data.guestMeal).toMatchObject({
      status: 'APPROVED',
      unitRate: '75.00',
      totalCharge: '150.00',
    });

    const rejectedDinner = await request(app)
      .patch(`/api/v1/guest-meals/${dinnerReq.body.data.guestMeal.id}/reject`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Kitchen capacity is full for dinner' });
    expect(rejectedDinner.status).toBe(200);
    expect(rejectedDinner.body.data.guestMeal).toMatchObject({
      status: 'REJECTED',
      rejectionReason: 'Kitchen capacity is full for dinner',
    });

    // Updating rates after approval must not mutate already-approved guest meals.
    await request(app)
      .put('/api/v1/guest-meals/config')
      .set('Cookie', adminCookie)
      .send({
        breakfastRate: '50.00',
        lunchRate: '120.00',
        dinnerRate: '130.00',
      });

    const storedLunch = await GuestMeal.findById(
      lunchReq.body.data.guestMeal.id,
    );
    expect(storedLunch.totalCharge.toString()).toBe('150.00');

    // Pending breakfast remains PENDING (must not be included in billing).
    expect(breakfastReq.body.data.guestMeal.status).toBe('PENDING');

    const dailyCounts = await request(app)
      .get('/api/v1/guest-meals/daily-counts')
      .set('Cookie', adminCookie)
      .query({ dateFrom: '2026-12-10', dateTo: '2026-12-11' });
    expect(dailyCounts.status).toBe(200);
    expect(dailyCounts.body.data.totals).toMatchObject({
      approvedGuests: 2,
      pendingGuests: 2,
      approvedRequests: 1,
      pendingRequests: 1,
    });

    const report = await request(app)
      .get('/api/v1/guest-meals/reports')
      .set('Cookie', adminCookie)
      .query({ periodMonth: '2026-12' });
    expect(report.status).toBe(200);
    expect(report.body.data.report.summary).toEqual({
      totalRequests: 1,
      totalGuests: 2,
      totalCharges: '150.00',
    });
    expect(report.body.data.report.byResident).toEqual([
      {
        residentId: resident.id,
        residentName: 'Billing Guest Resident',
        requests: 1,
        guests: 2,
        totalCharges: '150.00',
      },
    ]);

    const billPreview = await request(app)
      .post('/api/v1/payments/bills/preview')
      .set('Cookie', adminCookie)
      .send({
        periodMonth: '2026-12',
        messMode: 'FIXED',
        fixedMessCharge: '1000.00',
        dueDate: '2027-01-05',
      });
    expect(billPreview.status).toBe(200);
    expect(billPreview.body.data.preview[0]).toMatchObject({
      roomRent: '5000.00',
      messCharges: '1000.00',
      guestMealCharges: '150.00',
      totalPayable: '6150.00',
    });

    const generatedBills = await request(app)
      .post('/api/v1/payments/bills')
      .set('Cookie', adminCookie)
      .send({
        periodMonth: '2026-12',
        messMode: 'FIXED',
        fixedMessCharge: '1000.00',
        dueDate: '2027-01-05',
      });
    expect(generatedBills.status).toBe(201);
    expect(generatedBills.body.data.bills[0]).toMatchObject({
      guestMealCharges: '150.00',
      totalPayable: '6150.00',
      outstandingBalance: '6150.00',
    });
  });

  it('enforces role permissions and validates invalid inputs', async () => {
    const admin = await createUser({
      email: 'guest-rbac-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'guest-rbac-resident@example.test',
      role: 'resident',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));

    const residentConfigWrite = await request(app)
      .put('/api/v1/guest-meals/config')
      .set('Cookie', residentCookie)
      .send({
        breakfastRate: '10.00',
        lunchRate: '20.00',
        dinnerRate: '30.00',
      });
    expect(residentConfigWrite.status).toBe(403);

    const residentListAll = await request(app)
      .get('/api/v1/guest-meals')
      .set('Cookie', residentCookie);
    expect(residentListAll.status).toBe(403);

    const residentDailyCounts = await request(app)
      .get('/api/v1/guest-meals/daily-counts')
      .set('Cookie', residentCookie);
    expect(residentDailyCounts.status).toBe(403);

    const adminCreate = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', adminCookie)
      .send({
        date: '2026-12-20',
        mealType: 'lunch',
        guestCount: 2,
      });
    expect(adminCreate.status).toBe(403);

    const invalidGuestCount = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-20',
        mealType: 'lunch',
        guestCount: 0,
      });
    expect(invalidGuestCount.status).toBe(400);

    const invalidDate = await request(app)
      .post('/api/v1/guest-meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-02-31',
        mealType: 'lunch',
        guestCount: 2,
      });
    expect(invalidDate.status).toBe(400);
  });
});
