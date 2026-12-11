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
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/meals/model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_MEAL_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_meal_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Test User',
    email: `meal-user-${Date.now()}-${Math.random()}@example.test`,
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

async function login(email, loginPassword = password) {
  return request(app)
    .post('/api/v1/auth/login')
    .send({ email, password: loginPassword });
}

beforeAll(async () => {
  await mongoose.connect(testUri);
  await Promise.all([User.init(), RefreshSession.init(), Meal.init()]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    Meal.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('meal management APIs', () => {
  it('allows admins to create and update meals', async () => {
    const admin = await createUser({
      fullName: 'Meal Admin',
      email: 'meal-admin@example.test',
      role: 'admin',
    });
    const adminLogin = await login(admin.email);
    const cookie = cookieFrom(adminLogin, 'messmate_access');

    const created = await request(app)
      .post('/api/v1/meals')
      .set('Cookie', cookie)
      .send({
        date: '2026-12-11',
        mealType: 'lunch',
        menuItems: ['Dal', 'Rice', 'Salad'],
        startTime: '13:00',
        endTime: '14:30',
        description: 'Regular lunch',
        status: 'PUBLISHED',
      });

    expect(created.status).toBe(201);
    expect(created.body.data.meal).toMatchObject({
      date: '2026-12-11',
      mealType: 'lunch',
      status: 'PUBLISHED',
      startTime: '13:00',
      endTime: '14:30',
      attendanceCutoff: '2026-12-11T13:00:00.000Z',
    });

    const updated = await request(app)
      .patch(`/api/v1/meals/${created.body.data.meal.id}`)
      .set('Cookie', cookie)
      .send({
        menuItems: ['Dal fry', 'Jeera rice', 'Salad'],
        status: 'CANCELLED',
      });

    expect(updated.status).toBe(200);
    expect(updated.body.data.meal.status).toBe('CANCELLED');
    expect(updated.body.data.meal.menuItems).toEqual([
      'Dal fry',
      'Jeera rice',
      'Salad',
    ]);
  });

  it('rejects duplicate meal schedules and invalid time ranges', async () => {
    const admin = await createUser({
      email: 'meal-validation-admin@example.test',
      role: 'admin',
    });
    const cookie = cookieFrom(await login(admin.email), 'messmate_access');
    const payload = {
      date: '2026-12-12',
      mealType: 'dinner',
      menuItems: ['Paneer', 'Roti'],
      startTime: '19:00',
      endTime: '20:30',
    };

    const first = await request(app)
      .post('/api/v1/meals')
      .set('Cookie', cookie)
      .send(payload);
    expect(first.status).toBe(201);

    const duplicate = await request(app)
      .post('/api/v1/meals')
      .set('Cookie', cookie)
      .send(payload);
    expect(duplicate.status).toBe(409);

    const invalid = await request(app)
      .post('/api/v1/meals')
      .set('Cookie', cookie)
      .send({
        ...payload,
        date: '2026-12-13',
        startTime: '21:00',
        endTime: '20:00',
      });
    expect(invalid.status).toBe(400);
  });

  it('shows residents only published meals in date ranges', async () => {
    const admin = await createUser({
      email: 'meal-list-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'meal-resident@example.test',
    });
    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');

    await request(app)
      .post('/api/v1/meals')
      .set('Cookie', adminCookie)
      .send({
        date: '2026-12-14',
        mealType: 'breakfast',
        menuItems: ['Poha', 'Tea'],
        startTime: '08:00',
        endTime: '09:30',
        status: 'PUBLISHED',
      });
    await request(app)
      .post('/api/v1/meals')
      .set('Cookie', adminCookie)
      .send({
        date: '2026-12-15',
        mealType: 'lunch',
        menuItems: ['Thali'],
        startTime: '13:00',
        endTime: '14:30',
        status: 'DRAFT',
      });

    const response = await request(app)
      .get('/api/v1/meals?dateFrom=2026-12-14&dateTo=2026-12-20')
      .set('Cookie', residentCookie);

    expect(response.status).toBe(200);
    expect(response.body.data.meals).toHaveLength(1);
    expect(response.body.data.meals[0].menuItems).toEqual(['Poha', 'Tea']);
  });

  it('restricts meal creation and updates to admins', async () => {
    const resident = await createUser({
      email: 'meal-forbidden-resident@example.test',
    });
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');

    const created = await request(app)
      .post('/api/v1/meals')
      .set('Cookie', residentCookie)
      .send({
        date: '2026-12-16',
        mealType: 'breakfast',
        menuItems: ['Bread'],
        startTime: '08:00',
        endTime: '09:00',
      });
    expect(created.status).toBe(403);

    const meal = await Meal.create({
      date: new Date('2026-12-16T00:00:00.000Z'),
      mealType: 'breakfast',
      menuItems: ['Bread'],
      startTime: '08:00',
      endTime: '09:00',
      status: 'PUBLISHED',
      createdBy: resident._id,
      updatedBy: resident._id,
    });
    const updated = await request(app)
      .patch(`/api/v1/meals/${meal.id}`)
      .set('Cookie', residentCookie)
      .send({ status: 'CANCELLED' });
    expect(updated.status).toBe(403);
  });
});
