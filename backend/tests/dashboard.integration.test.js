import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [{ default: mongoose }, { default: app }, { default: User }, { default: RefreshSession }, { default: Meal }, { default: Attendance }, { default: Bill }, { default: Payment }, { default: request }] = await Promise.all([
  import('mongoose'), import('../src/app.js'), import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'), import('../src/modules/meals/model.js'),
  import('../src/modules/attendance/model.js'), import('../src/modules/payments/bill.model.js'),
  import('../src/modules/payments/payment.model.js'), import('supertest'),
]);

const testUri = process.env.MONGODB_DASHBOARD_TEST_URI || 'mongodb://127.0.0.1:27017/messmate_dashboard_test';
const password = 'correct-horse-battery-staple';
async function user(role, email) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({ fullName: `${role} user`, email, passwordHash: await bcrypt.hash(password, 4), role, status: 'ACTIVE' });
}
async function cookie(email) {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  return response.headers['set-cookie'].find((value) => value.startsWith('messmate_access=')).split(';', 1)[0];
}

beforeAll(async () => { await mongoose.connect(testUri); await Promise.all([User.init(), RefreshSession.init(), Meal.init(), Attendance.init(), Bill.init(), Payment.init()]); });
beforeEach(async () => { await Promise.all([User.deleteMany({}), RefreshSession.deleteMany({}), Meal.deleteMany({}), Attendance.deleteMany({}), Bill.deleteMany({}), Payment.deleteMany({})]); });
afterAll(async () => mongoose.disconnect());

describe('admin dashboard APIs', () => {
  it('keeps billing, collections, and outstanding dues distinct and exports reports', async () => {
    const admin = await user('admin', 'dashboard-admin@example.test');
    const resident = await user('resident', 'dashboard-resident@example.test');
    const adminCookie = await cookie(admin.email);
    await Meal.create({ date: new Date('2026-12-11T00:00:00.000Z'), mealType: 'lunch', menuItems: ['Rice'], startTime: '12:00', endTime: '14:00', status: 'PUBLISHED', createdBy: admin._id, updatedBy: admin._id });
    const meal = await Meal.findOne({ mealType: 'lunch' });
    await Attendance.create({ resident: resident._id, meal: meal._id, date: meal.date, mealType: 'lunch', status: 'PRESENT' });
    await Bill.create({ resident: resident._id, periodMonth: '2026-12', periodStart: new Date('2026-12-01'), periodEnd: new Date('2026-12-31'), roomRent: '1000.00', messCharges: '0.00', guestMealCharges: '0.00', totalPayable: '1000.00', amountPaid: '300.00', outstandingBalance: '700.00', dueDate: new Date('2026-12-20'), generatedBy: admin._id });
    await Payment.create({ transactionId: 'PAY-DASH-1', resident: resident._id, paymentDate: new Date('2026-12-05'), amount: '300.00', method: 'CASH', recordedBy: admin._id });
    const response = await request(app).get('/api/v1/dashboard?periodMonth=2026-12&date=2026-12-11').set('Cookie', adminCookie);
    expect(response.status).toBe(200);
    expect(response.body.data.statistics).toMatchObject({ totalResidents: 1, activeResidents: 1, expectedMeals: 1, mealAttendance: 1 });
    expect(response.body.data.financial).toMatchObject({ chargesGenerated: '1000.00', actualPaymentsReceived: '300.00', outstandingResidentDues: '700.00' });
    const exportResponse = await request(app).get('/api/v1/dashboard/reports/payments?format=xlsx').set('Cookie', adminCookie);
    expect(exportResponse.status).toBe(200);
    expect(exportResponse.headers['content-type']).toContain('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  });
});
