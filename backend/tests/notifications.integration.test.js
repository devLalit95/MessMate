import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: Announcement },
  { default: Notification },
  { default: Leave },
  { default: Meal },
  { default: Complaint },
  { default: Bill },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/notifications/announcement.model.js'),
  import('../src/modules/notifications/model.js'),
  import('../src/modules/leave/model.js'),
  import('../src/modules/meals/model.js'),
  import('../src/modules/complaints/model.js'),
  import('../src/modules/payments/bill.model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_NOTIFICATION_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_notification_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Notification User',
    email: `notify-${Date.now()}-${Math.random()}@example.test`,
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
    Announcement.init(),
    Notification.init(),
    Leave.init(),
    Meal.init(),
    Complaint.init(),
    Bill.init(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    Announcement.deleteMany({}),
    Notification.deleteMany({}),
    Leave.deleteMany({}),
    Meal.deleteMany({}),
    Complaint.deleteMany({}),
    Bill.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('notifications and announcements APIs', () => {
  it('publishes announcements to active residents and manages read/unread state', async () => {
    const admin = await createUser({
      email: 'notify-admin@example.test',
      fullName: 'Mess Admin',
      role: 'admin',
    });
    const activeResident = await createUser({
      email: 'notify-active@example.test',
      fullName: 'Active Resident',
    });
    const otherResident = await createUser({
      email: 'notify-other@example.test',
      fullName: 'Other Resident',
    });
    await createUser({
      email: 'notify-inactive@example.test',
      status: 'INACTIVE',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const activeCookie = cookieFrom(await login(activeResident.email));
    const otherCookie = cookieFrom(await login(otherResident.email));

    const published = await request(app)
      .post('/api/v1/notifications/announcements')
      .set('Cookie', adminCookie)
      .send({
        title: 'Water Tank Maintenance',
        message: 'Water supply will be paused tomorrow between 2 PM and 4 PM.',
        category: 'MAINTENANCE',
      });
    expect(published.status).toBe(201);
    expect(published.body.data.notifiedCount).toBe(2);

    const menuBroadcast = await request(app)
      .post('/api/v1/notifications/announcements')
      .set('Cookie', adminCookie)
      .send({
        title: 'Special Dinner Menu',
        message: 'Sunday dinner will feature Paneer Tikka and Gulab Jamun.',
        category: 'MENU_CHANGE',
      });
    expect(menuBroadcast.status).toBe(201);

    const announcements = await request(app)
      .get('/api/v1/notifications/announcements')
      .set('Cookie', activeCookie);
    expect(announcements.status).toBe(200);
    expect(announcements.body.data.announcements).toHaveLength(2);

    const ownUnread = await request(app)
      .get('/api/v1/notifications/me')
      .set('Cookie', activeCookie)
      .query({ unreadOnly: 'true' });
    expect(ownUnread.status).toBe(200);
    expect(ownUnread.body.data.unreadCount).toBe(2);
    expect(ownUnread.body.data.notifications).toHaveLength(2);

    const firstId = ownUnread.body.data.notifications[0].id;
    const wrongOwnerRead = await request(app)
      .patch(`/api/v1/notifications/${firstId}/read`)
      .set('Cookie', otherCookie);
    expect(wrongOwnerRead.status).toBe(404);

    const markedOne = await request(app)
      .patch(`/api/v1/notifications/${firstId}/read`)
      .set('Cookie', activeCookie);
    expect(markedOne.status).toBe(200);
    expect(markedOne.body.data.notification.isRead).toBe(true);

    const remainingUnread = await request(app)
      .get('/api/v1/notifications/me')
      .set('Cookie', activeCookie)
      .query({ unreadOnly: 'true' });
    expect(remainingUnread.body.data.unreadCount).toBe(1);
    expect(remainingUnread.body.data.notifications).toHaveLength(1);

    const markAll = await request(app)
      .patch('/api/v1/notifications/me/read-all')
      .set('Cookie', activeCookie);
    expect(markAll.status).toBe(200);
    expect(markAll.body.data.modifiedCount).toBe(1);

    const afterReadAll = await request(app)
      .get('/api/v1/notifications/me')
      .set('Cookie', activeCookie)
      .query({ unreadOnly: 'true' });
    expect(afterReadAll.body.data.unreadCount).toBe(0);
    expect(afterReadAll.body.data.notifications).toHaveLength(0);
  });

  it('triggers automatic notifications for menu changes, leave, complaints, and payment dues', async () => {
    const admin = await createUser({
      email: 'notify-auto-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'notify-auto-resident@example.test',
      fullName: 'Auto Resident',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));

    // 1. Meal published -> MENU_CHANGE notification
    const meal = await request(app)
      .post('/api/v1/meals')
      .set('Cookie', adminCookie)
      .send({
        date: '2026-12-22',
        mealType: 'lunch',
        menuItems: ['Rajma', 'Jeera Rice'],
        startTime: '13:00',
        endTime: '14:30',
        status: 'PUBLISHED',
      });
    expect(meal.status).toBe(201);

    // 2. Leave approved -> LEAVE_UPDATE notification
    const leave = await request(app)
      .post('/api/v1/leave')
      .set('Cookie', residentCookie)
      .send({
        startDate: '2026-12-24',
        endDate: '2026-12-26',
        reason: 'Going home for winter break',
      });
    await request(app)
      .patch(`/api/v1/leave/${leave.body.data.leave.id}/approve`)
      .set('Cookie', adminCookie);

    // 3. Complaint updated -> COMPLAINT_UPDATE notification
    const complaint = await request(app)
      .post('/api/v1/complaints')
      .set('Cookie', residentCookie)
      .send({
        category: 'INTERNET',
        description: 'Router on third floor disconnects frequently.',
      });
    await request(app)
      .patch(`/api/v1/complaints/${complaint.body.data.complaint.id}`)
      .set('Cookie', adminCookie)
      .send({
        status: 'IN_PROGRESS',
        assignedStaff: 'Ramesh',
      });

    // 4. Bill generated + explicit payment due reminder -> PAYMENT_DUE notifications
    await request(app)
      .post('/api/v1/payments/bills')
      .set('Cookie', adminCookie)
      .send({
        periodMonth: '2026-12',
        messMode: 'FIXED',
        fixedMessCharge: '1500.00',
        dueDate: '2027-01-05',
      });

    const dueReminder = await request(app)
      .post('/api/v1/notifications/payment-dues')
      .set('Cookie', adminCookie)
      .send({
        periodMonth: '2026-12',
      });
    expect(dueReminder.status).toBe(201);
    expect(dueReminder.body.data.notifiedCount).toBe(1);

    const residentNotifications = await request(app)
      .get('/api/v1/notifications/me')
      .set('Cookie', residentCookie);
    expect(residentNotifications.status).toBe(200);
    const types = residentNotifications.body.data.notifications.map((n) => n.type);
    expect(types).toContain('MENU_CHANGE');
    expect(types).toContain('LEAVE_UPDATE');
    expect(types).toContain('COMPLAINT_UPDATE');
    expect(types).toContain('PAYMENT_DUE');
  });

  it('enforces role boundaries and validates inputs', async () => {
    const admin = await createUser({
      email: 'notify-rbac-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'notify-rbac-resident@example.test',
    });

    const adminCookie = cookieFrom(await login(admin.email));
    const residentCookie = cookieFrom(await login(resident.email));

    const residentPublish = await request(app)
      .post('/api/v1/notifications/announcements')
      .set('Cookie', residentCookie)
      .send({
        title: 'Unauthorized',
        message: 'Should fail for resident',
      });
    expect(residentPublish.status).toBe(403);

    const residentDueNotify = await request(app)
      .post('/api/v1/notifications/payment-dues')
      .set('Cookie', residentCookie)
      .send({});
    expect(residentDueNotify.status).toBe(403);

    const residentAdminList = await request(app)
      .get('/api/v1/notifications')
      .set('Cookie', residentCookie);
    expect(residentAdminList.status).toBe(403);

    const adminOwnList = await request(app)
      .get('/api/v1/notifications/me')
      .set('Cookie', adminCookie);
    expect(adminOwnList.status).toBe(403);

    const invalidAnnouncement = await request(app)
      .post('/api/v1/notifications/announcements')
      .set('Cookie', adminCookie)
      .send({ title: 'Hi', message: 'No' });
    expect(invalidAnnouncement.status).toBe(400);
  });
});
