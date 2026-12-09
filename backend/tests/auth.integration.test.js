import { beforeAll, beforeEach, afterAll, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: request },
  { default: env },
] =
  await Promise.all([
    import('mongoose'),
    import('../src/app.js'),
    import('../src/modules/auth/model.js'),
    import('../src/modules/auth/refreshSession.model.js'),
    import('supertest'),
    import('../src/config/env.js'),
  ]);

const testUri =
  process.env.MONGODB_TEST_URI || 'mongodb://127.0.0.1:27017/messmate_test';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Test Resident',
    email: `resident-${Date.now()}-${Math.random()}@example.test`,
    passwordHash: await bcrypt.hash('correct-horse-battery-staple', 4),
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

describe('authentication and authorization', () => {
  it('creates new resident registrations in pending approval without logging them in', async () => {
    const response = await request(app).post('/api/v1/auth/register').send({
      fullName: 'New Resident',
      email: 'new-resident@example.test',
      password: 'a-very-long-password',
    });

    expect(response.status).toBe(201);
    expect(response.body.data.user.status).toBe('PENDING_APPROVAL');
    expect(response.headers['set-cookie']).toBeUndefined();
    const user = await User.findOne({ email: 'new-resident@example.test' }).select(
      '+passwordHash',
    );
    expect(user.passwordHash).not.toBe('a-very-long-password');
    expect(user.role).toBe('resident');
  });

  it('rejects role assignment in public registration and duplicate email addresses', async () => {
    const registration = {
      fullName: 'New Resident',
      email: 'duplicate@example.test',
      password: 'a-very-long-password',
    };

    const withRole = await request(app)
      .post('/api/v1/auth/register')
      .send({ ...registration, role: 'admin' });
    expect(withRole.status).toBe(400);

    await request(app).post('/api/v1/auth/register').send(registration);
    const duplicate = await request(app)
      .post('/api/v1/auth/register')
      .send(registration);
    expect(duplicate.status).toBe(409);
  });

  it('rejects passwords that exceed bcrypt byte limits during registration and login', async () => {
    const overByteLimit = `${'a'.repeat(70)}🙂`;
    const registration = await request(app)
      .post('/api/v1/auth/register')
      .send({
        fullName: 'Long Password',
        email: 'long-password@example.test',
        password: overByteLimit,
      });
    expect(registration.status).toBe(400);

    await createUser({ email: 'byte-login@example.test' });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'byte-login@example.test',
      password: overByteLimit,
    });
    expect(login.status).toBe(400);
  });

  it('blocks pending registrations from login and protected routes', async () => {
    await User.create({
      fullName: 'Awaiting Approval',
      email: 'pending@example.test',
      passwordHash: await (await import('bcrypt')).default.hash('correct-password', 4),
      role: 'resident',
      status: 'PENDING_APPROVAL',
    });

    const response = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'pending@example.test', password: 'correct-password' });

    expect(response.status).toBe(403);
    expect(response.body.success).toBe(false);
  });

  it('issues HttpOnly cookies and authenticates a resident from the access cookie', async () => {
    await createUser({ email: 'active@example.test' });

    const login = await request(app)
      .post('/api/v1/auth/login')
      .send({
        email: 'active@example.test',
        password: 'correct-horse-battery-staple',
      });

    expect(login.status).toBe(200);
    expect(cookieFrom(login, 'messmate_access')).toContain('messmate_access=');
    expect(login.headers['set-cookie'].join(';')).toContain('HttpOnly');
    expect(login.body.data.user.passwordHash).toBeUndefined();

    const profile = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieFrom(login, 'messmate_access'));
    expect(profile.status).toBe(200);
    expect(profile.body.data.user.email).toBe('active@example.test');
  });

  it('rotates refresh cookies and rejects reuse of the previous refresh token', async () => {
    await createUser({ email: 'refresh@example.test' });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'refresh@example.test',
      password: 'correct-horse-battery-staple',
    });
    const oldRefreshCookie = cookieFrom(login, 'messmate_refresh');

    const refresh = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', oldRefreshCookie);
    expect(refresh.status).toBe(200);
    expect(cookieFrom(refresh, 'messmate_refresh')).not.toBe(oldRefreshCookie);

    const reused = await request(app)
      .post('/api/v1/auth/refresh')
      .set('Cookie', oldRefreshCookie);
    expect(reused.status).toBe(401);
  });

  it('revokes the active session on logout', async () => {
    await createUser({ email: 'logout@example.test' });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'logout@example.test',
      password: 'correct-horse-battery-staple',
    });

    const response = await request(app)
      .post('/api/v1/auth/logout')
      .set('Cookie', cookieFrom(login, 'messmate_refresh'));
    expect(response.status).toBe(200);
    expect(response.headers['set-cookie'].join(';')).toContain('Expires=Thu, 01 Jan 1970');

    const profile = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieFrom(login, 'messmate_access'));
    expect(profile.status).toBe(401);
  });

  it('allows admins to approve pending residents and denies the same action to residents', async () => {
    const admin = await createUser({
      email: 'admin@example.test',
      fullName: 'Mess Admin',
      role: 'admin',
    });
    const pending = await createUser({
      email: 'approval@example.test',
      status: 'PENDING_APPROVAL',
    });
    const resident = await createUser({ email: 'ordinary@example.test' });
    const pendingId = pending.id;

    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: admin.email,
      password: 'correct-horse-battery-staple',
    });
    const residentLogin = await request(app).post('/api/v1/auth/login').send({
      email: resident.email,
      password: 'correct-horse-battery-staple',
    });

    const adminList = await request(app)
      .get('/api/v1/auth/registrations')
      .set('Cookie', cookieFrom(adminLogin, 'messmate_access'));
    expect(adminList.status).toBe(200);
    expect(adminList.body.data.registrations.map((user) => user.id)).toContain(
      pendingId,
    );

    const residentList = await request(app)
      .get('/api/v1/auth/registrations')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));
    expect(residentList.status).toBe(403);

    const forbidden = await request(app)
      .patch(`/api/v1/auth/registrations/${pendingId}/approve`)
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));
    expect(forbidden.status).toBe(403);

    const approved = await request(app)
      .patch(`/api/v1/auth/registrations/${pendingId}/approve`)
      .set('Cookie', cookieFrom(adminLogin, 'messmate_access'));
    expect(approved.status).toBe(200);
    expect(approved.body.data.user.status).toBe('ACTIVE');
  });

  it('revokes resident sessions when an admin deactivates the account', async () => {
    const admin = await createUser({
      email: 'status-admin@example.test',
      role: 'admin',
      fullName: 'Status Admin',
    });
    const resident = await createUser({ email: 'status-resident@example.test' });
    const adminLogin = await request(app).post('/api/v1/auth/login').send({
      email: admin.email,
      password: 'correct-horse-battery-staple',
    });
    const residentLogin = await request(app).post('/api/v1/auth/login').send({
      email: resident.email,
      password: 'correct-horse-battery-staple',
    });

    const deactivated = await request(app)
      .patch(`/api/v1/auth/residents/${resident.id}/status`)
      .set('Cookie', cookieFrom(adminLogin, 'messmate_access'))
      .send({ status: 'INACTIVE' });
    expect(deactivated.status).toBe(200);
    expect(deactivated.body.data.user.status).toBe('INACTIVE');

    const profile = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', cookieFrom(residentLogin, 'messmate_access'));
    expect(profile.status).toBe(401);
  });

  it('supports a development-only dummy password reset and invalidates previous sessions', async () => {
    await createUser({ email: 'reset@example.test' });
    const login = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@example.test',
      password: 'correct-horse-battery-staple',
    });
    const oldAccessCookie = cookieFrom(login, 'messmate_access');

    const resetRequest = await request(app)
      .post('/api/v1/auth/forgot-password')
      .send({ email: 'reset@example.test' });
    expect(resetRequest.status).toBe(200);
    expect(resetRequest.body.data.resetToken).toBeTypeOf('string');

    const reset = await request(app).post('/api/v1/auth/reset-password').send({
      token: resetRequest.body.data.resetToken,
      password: 'another-long-password',
    });
    expect(reset.status).toBe(200);

    const oldSession = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', oldAccessCookie);
    expect(oldSession.status).toBe(401);

    const newLogin = await request(app).post('/api/v1/auth/login').send({
      email: 'reset@example.test',
      password: 'another-long-password',
    });
    expect(newLogin.status).toBe(200);
  });

  it('does not expose dummy reset tokens outside development and test', async () => {
    const previousEnvironment = env.nodeEnv;
    env.nodeEnv = 'production';
    let response;
    try {
      response = await request(app)
        .post('/api/v1/auth/forgot-password')
        .send({ email: 'reset@example.test' });
    } finally {
      env.nodeEnv = previousEnvironment;
    }

    expect(response.status).toBe(503);
    expect(response.body.data).toBeUndefined();
  });
});
