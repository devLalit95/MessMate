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
const [{ default: Leave }, { default: Expense }, { default: ExpenseCategory }, { default: ExpensePayment }] = await Promise.all([
  import('../src/modules/leave/model.js'), import('../src/modules/expenses/expense.model.js'),
  import('../src/modules/expenses/expenseCategory.model.js'), import('../src/modules/expenses/expensePayment.model.js'),
]);
async function user(role, email) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({ fullName: `${role} user`, email, passwordHash: await bcrypt.hash(password, 4), role, status: 'ACTIVE' });
}
async function cookie(email) {
  const response = await request(app).post('/api/v1/auth/login').send({ email, password });
  return response.headers['set-cookie'].find((value) => value.startsWith('messmate_access=')).split(';', 1)[0];
}

beforeAll(async () => { await mongoose.connect(testUri); await Promise.all([User.init(), RefreshSession.init(), Meal.init(), Attendance.init(), Bill.init(), Payment.init()]); });
beforeEach(async () => { await Promise.all([User.deleteMany({}), RefreshSession.deleteMany({}), Meal.deleteMany({}), Attendance.deleteMany({}), Bill.deleteMany({}), Payment.deleteMany({}), Leave.deleteMany({}), Expense.deleteMany({}), ExpenseCategory.deleteMany({}), ExpensePayment.deleteMany({})]); });
afterAll(async () => mongoose.disconnect());

describe('admin dashboard APIs', () => {
  it('counts current unpaid balances across periods and excludes approved leave from expected meals', async () => {
    const admin = await user('admin', 'dashboard-balances-admin@example.test');
    const resident = await user('resident', 'dashboard-balances-resident@example.test');
    const adminCookie = await cookie(admin.email);
    await Meal.create({ date: new Date('2026-12-11'), mealType: 'lunch', menuItems: ['Rice'], startTime: '12:00', endTime: '14:00', status: 'PUBLISHED', createdBy: admin._id, updatedBy: admin._id });
    await Leave.create({ resident: resident._id, startDate: new Date('2026-12-10'), endDate: new Date('2026-12-12'), reason: 'Family visit', status: 'APPROVED' });
    await Bill.create({ resident: resident._id, periodMonth: '2026-11', periodStart: new Date('2026-11-01'), periodEnd: new Date('2026-11-30'), roomRent: '1000.00', totalPayable: '1000.00', amountPaid: '0.00', outstandingBalance: '1000.00', dueDate: new Date('2026-11-20'), generatedBy: admin._id });
    const category = await ExpenseCategory.create({ name: 'Demo grocery', key: 'demo grocery' });
    const expense = await Expense.create({ expenseId: 'DASH-OLD-EXPENSE', title: 'Older expense', category: category._id, totalAmount: '900.00', expenseDate: new Date('2026-11-01'), createdBy: admin._id, updatedBy: admin._id });
    await ExpensePayment.create({ paymentId: 'DASH-OLD-PAYMENT', expense: expense._id, amount: '400.00', paymentDate: new Date('2026-11-02'), method: 'CASH', recordedBy: admin._id });
    const response = await request(app).get('/api/v1/dashboard?periodMonth=2026-12&date=2026-12-11').set('Cookie', adminCookie);
    expect(response.status).toBe(200);
    expect(response.body.data.statistics).toMatchObject({ expectedMeals: 0, pendingPayments: 1 });
    expect(response.body.data.financial).toMatchObject({ chargesGenerated: '0.00', outstandingResidentDues: '1000.00', pendingSupplierPayables: '500.00' });
    expect((await request(app).get('/api/v1/dashboard?periodMonth=2026-13').set('Cookie', adminCookie)).status).toBe(400);
  });

  it('applies resident report date filters to account creation dates', async () => {
    const admin = await user('admin', 'dashboard-report-admin@example.test');
    const resident = await user('resident', 'dashboard-report-resident@example.test');
    await User.collection.updateOne({ _id: resident._id }, { $set: { createdAt: new Date('2026-01-15') } });
    const adminCookie = await cookie(admin.email);
    const included = await request(app).get('/api/v1/dashboard/reports/residents?dateFrom=2026-01-01&dateTo=2026-01-31').set('Cookie', adminCookie);
    const excluded = await request(app).get('/api/v1/dashboard/reports/residents?dateFrom=2026-02-01&dateTo=2026-02-28').set('Cookie', adminCookie);
    expect(included.body.data.rows).toHaveLength(1);
    expect(excluded.body.data.rows).toHaveLength(0);
  });

  it('rejects oversized reports instead of silently truncating them', async () => {
    const admin = await user('admin', 'dashboard-limit-admin@example.test');
    const resident = await user('resident', 'dashboard-limit-resident@example.test');
    const adminCookie = await cookie(admin.email);
    await Attendance.insertMany(Array.from({ length: 1001 }, () => ({ resident: resident._id, meal: new mongoose.Types.ObjectId(), date: new Date('2026-12-11'), mealType: 'lunch', status: 'PRESENT' })));
    const response = await request(app).get('/api/v1/dashboard/reports/attendance?format=xlsx').set('Cookie', adminCookie);
    expect(response.status).toBe(413);
    expect(response.body.message).toContain('narrow the date range');
  });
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
