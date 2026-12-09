import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_RESIDENT_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_resident_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Test Resident',
    email: `resident-${Date.now()}-${Math.random()}@example.test`,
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
  await User.init();
  await RefreshSession.init();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), RefreshSession.deleteMany({})]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('resident management APIs', () => {
  it('creates a resident account with a temporary password and requires first-login change', async () => {
    const admin = await createUser({
      fullName: 'Mess Admin',
      email: 'resident-admin@example.test',
      role: 'admin',
    });
    const adminLogin = await login(admin.email);

    const created = await request(app)
      .post('/api/v1/residents')
      .set('Cookie', cookieFrom(adminLogin, 'messmate_access'))
      .send({
        fullName: 'Jordan Resident',
        email: 'jordan@example.test',
        phone: '55512345',
        address: '12 Sample Street',
        emergencyContact: {
          name: 'Taylor Contact',
          phone: '55554321',
          relationship: 'Sibling',
        },
        roomNumber: 'A-12',
        joiningDate: '2026-12-01',
        monthlyRent: '12500.50',
        temporaryPassword: 'first-login-password',
      });

    expect(created.status).toBe(201);
    expect(created.body.data.resident).toMatchObject({
      fullName: 'Jordan Resident',
      email: 'jordan@example.test',
      role: 'resident',
      status: 'ACTIVE',
      mustChangePassword: true,
      roomNumber: 'A-12',
      monthlyRent: '12500.50',
    });
    expect(JSON.stringify(created.body)).not.toContain('first-login-password');

    const residentLogin = await login('jordan@example.test', 'first-login-password');
    expect(residentLogin.status).toBe(200);
    expect(residentLogin.body.data.user.mustChangePassword).toBe(true);

    const profileBeforeChange = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));
    expect(profileBeforeChange.status).toBe(200);
    expect(profileBeforeChange.body.data.user.mustChangePassword).toBe(true);

    const blockedProfile = await request(app)
      .get('/api/v1/residents/me')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));
    expect(blockedProfile.status).toBe(403);
    expect(blockedProfile.body.code).toBe('PASSWORD_CHANGE_REQUIRED');

    const changed = await request(app)
      .post('/api/v1/auth/change-password')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'))
      .send({
        currentPassword: 'first-login-password',
        newPassword: 'a-different-password',
      });
    expect(changed.status).toBe(200);
    expect(changed.body.data.user.mustChangePassword).toBe(false);

    const refreshedProfile = await request(app)
      .get('/api/v1/residents/me')
      .set('Cookie', cookieFrom(changed, 'messmate_access'));
    expect(refreshedProfile.status).toBe(200);
    expect(refreshedProfile.body.data.resident.roomNumber).toBe('A-12');
  });

  it('restricts resident listing and creation to admins', async () => {
    const resident = await createUser();
    const residentLogin = await login(resident.email);

    const list = await request(app)
      .get('/api/v1/residents')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));
    expect(list.status).toBe(403);

    const create = await request(app)
      .post('/api/v1/residents')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'))
      .send({});
    expect(create.status).toBe(403);
  });

  it('filters, searches, paginates, and returns residents without auth secrets', async () => {
    const admin = await createUser({
      fullName: 'List Admin',
      email: 'list-admin@example.test',
      role: 'admin',
    });
    const residentLogin = await login(admin.email);
    await Promise.all([
      createUser({
        fullName: 'Sam North',
        email: 'sam-north@example.test',
        residentProfile: {
          roomNumber: 'B-10',
          monthlyRent: mongoose.Types.Decimal128.fromString('9000.00'),
        },
      }),
      createUser({
        fullName: 'Sam South',
        email: 'sam-south@example.test',
        residentProfile: {
          roomNumber: 'B-11',
          monthlyRent: mongoose.Types.Decimal128.fromString('9500.00'),
        },
      }),
      createUser({
        fullName: 'Alex West',
        email: 'alex-west@example.test',
        residentProfile: {
          roomNumber: 'C-01',
          monthlyRent: mongoose.Types.Decimal128.fromString('10000.00'),
        },
      }),
    ]);

    const response = await request(app)
      .get('/api/v1/residents?search=sam&roomNumber=B-10&page=1&limit=1')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));

    expect(response.status).toBe(200);
    expect(response.body.data.residents).toHaveLength(1);
    expect(response.body.data.residents[0].fullName).toBe('Sam North');
    expect(response.body.meta).toMatchObject({
      page: 1,
      limit: 1,
      total: 1,
      pages: 1,
    });
    expect(JSON.stringify(response.body)).not.toContain('passwordHash');
  });

  it('allows residents to update permitted own profile fields but not room or rent', async () => {
    const resident = await createUser({
      email: 'self-profile@example.test',
      residentProfile: {
        roomNumber: 'C-10',
        monthlyRent: mongoose.Types.Decimal128.fromString('11000.00'),
      },
    });
    const residentLogin = await login(resident.email);
    const cookie = cookieFrom(residentLogin, 'messmate_access');

    const updated = await request(app)
      .patch('/api/v1/residents/me')
      .set('Cookie', cookie)
      .send({
        phone: '55598765',
        address: 'Updated address',
        emergencyContact: {
          name: 'Morgan Contact',
          phone: '55510101',
          relationship: 'Parent',
        },
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.resident).toMatchObject({
      phone: '55598765',
      address: 'Updated address',
      emergencyContact: {
        name: 'Morgan Contact',
        phone: '55510101',
        relationship: 'Parent',
      },
      roomNumber: 'C-10',
      monthlyRent: '11000.00',
    });

    const forbiddenUpdate = await request(app)
      .patch('/api/v1/residents/me')
      .set('Cookie', cookie)
      .send({ roomNumber: 'C-99' });
    expect(forbiddenUpdate.status).toBe(400);
  });

  it('allows admins to edit resident information and deactivate accounts', async () => {
    const admin = await createUser({
      email: 'edit-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'editable@example.test',
      residentProfile: {
        roomNumber: 'D-02',
        monthlyRent: mongoose.Types.Decimal128.fromString('8000.00'),
      },
    });
    const adminLogin = await login(admin.email);
    const residentLogin = await login(resident.email);
    const adminCookie = cookieFrom(adminLogin, 'messmate_access');

    const updated = await request(app)
      .patch(`/api/v1/residents/${resident.id}`)
      .set('Cookie', adminCookie)
      .send({
        roomNumber: 'D-03',
        monthlyRent: '8750.25',
        leavingDate: '2027-12-31',
      });
    expect(updated.status).toBe(200);
    expect(updated.body.data.resident.roomNumber).toBe('D-03');
    expect(updated.body.data.resident.monthlyRent).toBe('8750.25');

    const deactivated = await request(app)
      .patch(`/api/v1/residents/${resident.id}/status`)
      .set('Cookie', adminCookie)
      .send({ status: 'INACTIVE' });
    expect(deactivated.status).toBe(200);

    const profile = await request(app)
      .get('/api/v1/residents/me')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));
    expect(profile.status).toBe(401);
  });

  it('rejects invalid rents, duplicate emails, and leaving dates before joining dates', async () => {
    const admin = await createUser({
      email: 'validation-admin@example.test',
      role: 'admin',
    });
    const adminLogin = await login(admin.email);
    const cookie = cookieFrom(adminLogin, 'messmate_access');
    const residentInput = {
      fullName: 'Valid Resident',
      email: 'validation-resident@example.test',
      temporaryPassword: 'temporary-password',
      joiningDate: '2026-12-15',
      monthlyRent: '1000.00',
    };

    const invalidRent = await request(app)
      .post('/api/v1/residents')
      .set('Cookie', cookie)
      .send({ ...residentInput, email: 'bad-rent@example.test', monthlyRent: '1.239' });
    expect(invalidRent.status).toBe(400);

    const invalidDates = await request(app)
      .post('/api/v1/residents')
      .set('Cookie', cookie)
      .send({
        ...residentInput,
        email: 'bad-dates@example.test',
        leavingDate: '2026-12-14',
      });
    expect(invalidDates.status).toBe(400);

    await request(app).post('/api/v1/residents').set('Cookie', cookie).send(residentInput);
    const duplicate = await request(app)
      .post('/api/v1/residents')
      .set('Cookie', cookie)
      .send(residentInput);
    expect(duplicate.status).toBe(409);
  });
});
