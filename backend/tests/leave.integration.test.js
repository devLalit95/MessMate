import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: Leave },
  { default: Meal },
  { default: Attendance },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/leave/model.js'),
  import('../src/modules/meals/model.js'),
  import('../src/modules/attendance/model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_LEAVE_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_leave_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Test User',
    email: `leave-${Date.now()}-${Math.random()}@example.test`,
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

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([
    User.init(),
    RefreshSession.init(),
    Leave.init(),
    Meal.init(),
    Attendance.init(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    Leave.deleteMany({}),
    Meal.deleteMany({}),
    Attendance.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('leave management APIs', () => {
  it('allows a resident to submit, view, and cancel a pending leave', async () => {
    const resident = await createUser({
      email: 'leave-resident@example.test',
      fullName: 'Leave Resident',
    });
    const cookie = cookieFrom(await login(resident.email), 'messmate_access');

    const submitted = await request(app)
      .post('/api/v1/leave')
      .set('Cookie', cookie)
      .send({
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        reason: 'Traveling to attend a family event',
      });
    expect(submitted.status).toBe(201);
    expect(submitted.body.data.leave).toMatchObject({
      status: 'PENDING',
      startDate: '2026-12-20',
      endDate: '2026-12-22',
    });

    const own = await request(app)
      .get('/api/v1/leave/me')
      .set('Cookie', cookie);
    expect(own.status).toBe(200);
    expect(own.body.data.leaves).toHaveLength(1);

    const cancelled = await request(app)
      .patch(`/api/v1/leave/${submitted.body.data.leave.id}/cancel`)
      .set('Cookie', cookie);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.data.leave.status).toBe('CANCELLED');
  });

  it('rejects invalid and overlapping leave requests', async () => {
    const resident = await createUser({
      email: 'leave-overlap@example.test',
    });
    const cookie = cookieFrom(await login(resident.email), 'messmate_access');

    const invalid = await request(app)
      .post('/api/v1/leave')
      .set('Cookie', cookie)
      .send({
        startDate: '2026-12-20',
        endDate: '2026-12-19',
        reason: 'Invalid leave date range',
      });
    expect(invalid.status).toBe(400);

    await request(app)
      .post('/api/v1/leave')
      .set('Cookie', cookie)
      .send({
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        reason: 'First leave request',
      });
    const overlap = await request(app)
      .post('/api/v1/leave')
      .set('Cookie', cookie)
      .send({
        startDate: '2026-12-22',
        endDate: '2026-12-24',
        reason: 'Overlapping leave request',
      });
    expect(overlap.status).toBe(409);
  });

  it('allows admins to list, approve, and reject leave requests', async () => {
    const admin = await createUser({
      email: 'leave-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'leave-admin-resident@example.test',
    });
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');
    const submitted = await request(app)
      .post('/api/v1/leave')
      .set('Cookie', residentCookie)
      .send({
        startDate: '2099-12-20',
        endDate: '2099-12-22',
        reason: 'Long trip',
      });

    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    const list = await request(app)
      .get('/api/v1/leave?status=PENDING')
      .set('Cookie', adminCookie);
    expect(list.status).toBe(200);
    expect(list.body.data.leaves).toHaveLength(1);

    const approved = await request(app)
      .patch(`/api/v1/leave/${submitted.body.data.leave.id}/approve`)
      .set('Cookie', adminCookie);
    expect(approved.status).toBe(200);
    expect(approved.body.data.leave.status).toBe('APPROVED');

    const second = await request(app)
      .post('/api/v1/leave')
      .set('Cookie', residentCookie)
      .send({
        startDate: '2099-12-24',
        endDate: '2099-12-25',
        reason: 'Second trip',
      });
    const rejected = await request(app)
      .patch(`/api/v1/leave/${second.body.data.leave.id}/reject`)
      .set('Cookie', adminCookie)
      .send({ reason: 'Insufficient coverage during this period' });
    expect(rejected.status).toBe(200);
    expect(rejected.body.data.leave.status).toBe('REJECTED');
    expect(rejected.body.data.leave.rejectionReason).toBe(
      'Insufficient coverage during this period',
    );
  });

  it('integrates approved leave with attendance and restricts resident listing', async () => {
    const resident = await createUser({
      email: 'leave-attendance-resident@example.test',
    });
    const admin = await createUser({
      email: 'leave-attendance-admin@example.test',
      role: 'admin',
    });
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');
    const submitted = await request(app)
      .post('/api/v1/leave')
      .set('Cookie', residentCookie)
      .send({
        startDate: '2099-12-20',
        endDate: '2099-12-22',
        reason: 'Approved travel',
      });

    const meal = await Meal.create({
      date: new Date('2099-12-21T00:00:00.000Z'),
      mealType: 'lunch',
      menuItems: ['Rice', 'Dal'],
      startTime: '13:00',
      endTime: '14:30',
      status: 'PUBLISHED',
      createdBy: admin._id,
      updatedBy: admin._id,
    });
    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    await request(app)
      .patch(`/api/v1/leave/${submitted.body.data.leave.id}/approve`)
      .set('Cookie', adminCookie);

    const marked = await request(app)
      .post(`/api/v1/attendance/meals/${meal.id}`)
      .set('Cookie', residentCookie)
      .send({ status: 'PRESENT' });
    expect(marked.status).toBe(409);

    const residentList = await request(app)
      .get('/api/v1/leave')
      .set('Cookie', residentCookie);
    expect(residentList.status).toBe(403);
  });
});
