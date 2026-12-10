import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: Meal },
  { default: Attendance },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/meals/model.js'),
  import('../src/modules/attendance/model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_ATTENDANCE_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_attendance_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Test User',
    email: `attendance-${Date.now()}-${Math.random()}@example.test`,
    passwordHash: await bcrypt.hash(password, 4),
    role: 'resident',
    status: 'ACTIVE',
    ...overrides,
  });
}

function cookieFrom(response, name) {
  const cookie = response.headers['set-cookie']?.find((value) =>
    value.startsWith(`${name}=`),
  );
  return cookie?.split(';', 1)[0];
}

async function login(email) {
  return request(app).post('/api/v1/auth/login').send({ email, password });
}

async function createMeal(adminId, overrides = {}) {
  return Meal.create({
    date: new Date('2099-12-11T00:00:00.000Z'),
    mealType: 'lunch',
    menuItems: ['Rice', 'Dal'],
    startTime: '13:00',
    endTime: '14:30',
    status: 'PUBLISHED',
    createdBy: adminId,
    updatedBy: adminId,
    ...overrides,
  });
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([
    User.init(),
    RefreshSession.init(),
    Meal.init(),
    Attendance.init(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    Meal.deleteMany({}),
    Attendance.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('meal attendance APIs', () => {
  it('allows residents to mark and cancel attendance before cutoff', async () => {
    const admin = await createUser({
      email: 'attendance-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'attendance-resident@example.test',
      fullName: 'Attendance Resident',
    });
    const meal = await createMeal(admin._id);
    const cookie = cookieFrom(await login(resident.email), 'messmate_access');

    const marked = await request(app)
      .post(`/api/v1/attendance/meals/${meal.id}`)
      .set('Cookie', cookie)
      .send({ status: 'PRESENT' });

    expect(marked.status).toBe(201);
    expect(marked.body.data.attendance).toMatchObject({
      status: 'PRESENT',
      residentId: resident.id,
      mealId: meal.id,
    });

    const duplicate = await request(app)
      .post(`/api/v1/attendance/meals/${meal.id}`)
      .set('Cookie', cookie)
      .send({ status: 'PRESENT' });
    expect(duplicate.status).toBe(409);

    const cancelled = await request(app)
      .delete(`/api/v1/attendance/meals/${meal.id}`)
      .set('Cookie', cookie);

    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.attendance.status).toBe('CANCELLED');
  });

  it('prevents duplicate resident records and resident updates after cutoff', async () => {
    const admin = await createUser({
      email: 'attendance-cutoff-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'attendance-cutoff-resident@example.test',
    });
    const meal = await createMeal(admin._id, {
      date: new Date('2000-01-01T00:00:00.000Z'),
      startTime: '00:01',
    });
    const cookie = cookieFrom(await login(resident.email), 'messmate_access');

    const marked = await request(app)
      .post(`/api/v1/attendance/meals/${meal.id}`)
      .set('Cookie', cookie)
      .send({ status: 'PRESENT' });
    expect(marked.status).toBe(400);

    const cutoffMeal = await createMeal(admin._id, {
      mealType: 'breakfast',
      date: new Date('2000-01-02T00:00:00.000Z'),
      startTime: '00:01',
    });
    await Attendance.create({
      resident: resident._id,
      meal: cutoffMeal._id,
      date: cutoffMeal.date,
      mealType: cutoffMeal.mealType,
      status: 'PRESENT',
      source: 'RESIDENT',
    });

    const cancelled = await request(app)
      .delete(`/api/v1/attendance/meals/${cutoffMeal.id}`)
      .set('Cookie', cookie);
    expect(cancelled.status).toBe(400);
  });

  it('allows admins to list attendance and correct it with a reason', async () => {
    const admin = await createUser({
      email: 'attendance-list-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'attendance-list-resident@example.test',
      fullName: 'List Resident',
    });
    const meal = await createMeal(admin._id);
    const attendance = await Attendance.create({
      resident: resident._id,
      meal: meal._id,
      date: meal.date,
      mealType: meal.mealType,
      status: 'ABSENT',
      source: 'RESIDENT',
    });

    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    const list = await request(app)
      .get(`/api/v1/attendance?date=2099-12-11&mealType=lunch`)
      .set('Cookie', adminCookie);
    expect(list.status).toBe(200);
    expect(list.body.data.attendance).toHaveLength(1);

    const corrected = await request(app)
      .patch(`/api/v1/attendance/${attendance.id}`)
      .set('Cookie', adminCookie)
      .send({
        status: 'PRESENT',
        reason: 'Resident arrived before meal service completed',
      });
    expect(corrected.status).toBe(200);
    expect(corrected.body.data.attendance.status).toBe('PRESENT');
    expect(corrected.body.data.attendance.correctionReason).toBe(
      'Resident arrived before meal service completed',
    );
  });

  it('restricts attendance management to residents and admins appropriately', async () => {
    const resident = await createUser({
      email: 'attendance-role-resident@example.test',
    });
    const meal = await createMeal(resident._id);
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');

    const list = await request(app)
      .get('/api/v1/attendance')
      .set('Cookie', residentCookie);
    expect(list.status).toBe(403);

    const otherAdmin = await createUser({
      email: 'attendance-role-admin@example.test',
      role: 'admin',
    });
    const adminCookie = cookieFrom(await login(otherAdmin.email), 'messmate_access');
    const residentMark = await request(app)
      .post(`/api/v1/attendance/meals/${meal.id}`)
      .set('Cookie', residentCookie)
      .send({ status: 'PRESENT' });
    expect(residentMark.status).toBe(201);

    const residentList = await request(app)
      .get('/api/v1/attendance/me')
      .set('Cookie', residentCookie);
    expect(residentList.status).toBe(200);

    const forbiddenCorrection = await request(app)
      .patch(`/api/v1/attendance/${residentList.body.data.attendance[0].id}`)
      .set('Cookie', adminCookie)
      .send({ status: 'ABSENT', reason: 'Checked kitchen register' });
    expect(forbiddenCorrection.status).toBe(200);
  });
});
