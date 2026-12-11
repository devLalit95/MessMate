import { rm } from 'node:fs/promises';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';
process.env.EXPENSE_UPLOAD_DIR = `/tmp/messmate-expense-tests-${process.pid}`;

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: Expense },
  { default: ExpenseCategory },
  { default: ExpensePayment },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/expenses/expense.model.js'),
  import('../src/modules/expenses/expenseCategory.model.js'),
  import('../src/modules/expenses/expensePayment.model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_EXPENSE_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_expense_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Expense User',
    email: `expense-${Date.now()}-${Math.random()}@example.test`,
    passwordHash: await bcrypt.hash(password, 4),
    role: 'admin',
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
    Expense.init(),
    ExpenseCategory.init(),
    ExpensePayment.init(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    Expense.deleteMany({}),
    ExpenseCategory.deleteMany({}),
    ExpensePayment.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
  await rm(process.env.EXPENSE_UPLOAD_DIR, { recursive: true, force: true });
});

describe('expense management APIs', () => {
  it('creates default categories, records expenses, and tracks separate partial payments', async () => {
    const admin = await createUser({ email: 'expense-admin@example.test' });
    const cookie = cookieFrom(await login(admin.email), 'messmate_access');

    const categories = await request(app)
      .get('/api/v1/expenses/categories')
      .set('Cookie', cookie);
    expect(categories.status).toBe(200);
    expect(categories.body.data.categories.map(({ name }) => name)).toContain('Grocery');
    const category = categories.body.data.categories.find(({ name }) => name === 'Grocery');

    const created = await request(app)
      .post('/api/v1/expenses')
      .set('Cookie', cookie)
      .send({
        title: 'Monthly rice purchase',
        categoryId: category.id,
        description: 'Rice bags for the kitchen',
        totalAmount: '5000.00',
        expenseDate: '2026-12-03',
        vendor: 'Local wholesaler',
      });
    expect(created.status).toBe(201);
    expect(created.body.data.expense).toMatchObject({
      title: 'Monthly rice purchase',
      incurredAmount: '5000.00',
      amountPaid: '0.00',
      remainingAmount: '5000.00',
      paymentStatus: 'UNPAID',
    });
    const listed = await request(app)
      .get('/api/v1/expenses?periodMonth=2026-12')
      .set('Cookie', cookie);
    expect(listed.status).toBe(200);
    expect(listed.body.data.expenses).toHaveLength(1);

    const first = await request(app)
      .post(`/api/v1/expenses/${created.body.data.expense.id}/payments`)
      .set('Cookie', cookie)
      .send({
        amount: '3000.00',
        paymentDate: '2026-12-04',
        method: 'UPI',
        reference: 'UPI-7788',
      });
    expect(first.status).toBe(201);
    expect(first.body.data.expense).toMatchObject({
      incurredAmount: '5000.00',
      amountPaid: '3000.00',
      remainingAmount: '2000.00',
      percentPaid: 60,
      paymentStatus: 'PARTIALLY_PAID',
    });

    const second = await request(app)
      .post(`/api/v1/expenses/${created.body.data.expense.id}/payments`)
      .set('Cookie', cookie)
      .send({
        amount: '2000.00',
        paymentDate: '2026-12-05',
        method: 'CASH',
      });
    expect(second.status).toBe(201);
    expect(second.body.data.expense).toMatchObject({
      amountPaid: '5000.00',
      remainingAmount: '0.00',
      percentPaid: 100,
      paymentStatus: 'PAID',
    });
    expect(second.body.data.payments).toHaveLength(2);
    const history = await request(app)
      .get(`/api/v1/expenses/${created.body.data.expense.id}`)
      .set('Cookie', cookie);
    expect(history.status).toBe(200);
    expect(history.body.data.payments).toHaveLength(2);

    const overpayment = await request(app)
      .post(`/api/v1/expenses/${created.body.data.expense.id}/payments`)
      .set('Cookie', cookie)
      .send({
        amount: '0.01',
        paymentDate: '2026-12-06',
        method: 'CASH',
      });
    expect(overpayment.status).toBe(400);

    const updated = await request(app)
      .patch(`/api/v1/expenses/${created.body.data.expense.id}`)
      .set('Cookie', cookie)
      .send({ title: 'Monthly rice and lentils' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.expense.auditHistory.at(-1)).toMatchObject({
      action: 'UPDATED',
      changes: [
        { field: 'title', from: 'Monthly rice purchase', to: 'Monthly rice and lentils' },
      ],
    });
  });

  it('allows custom categories and filters expenses in monthly incurred and paid reports', async () => {
    const admin = await createUser({ email: 'expense-report-admin@example.test' });
    const cookie = cookieFrom(await login(admin.email), 'messmate_access');
    const categoryResponse = await request(app)
      .post('/api/v1/expenses/categories')
      .set('Cookie', cookie)
      .send({ name: 'Equipment Repair' });
    expect(categoryResponse.status).toBe(201);

    const expense = await request(app)
      .post('/api/v1/expenses')
      .set('Cookie', cookie)
      .send({
        title: 'Water pump repair',
        categoryId: categoryResponse.body.data.category.id,
        totalAmount: '1200.00',
        expenseDate: '2026-12-10',
        vendor: 'Service technician',
      });
    const expenseId = expense.body.data.expense.id;

    await request(app)
      .post(`/api/v1/expenses/${expenseId}/payments`)
      .set('Cookie', cookie)
      .send({
        amount: '450.00',
        paymentDate: '2026-12-12',
        method: 'BANK_TRANSFER',
      });

    const report = await request(app)
      .get('/api/v1/expenses/reports/monthly?periodMonth=2026-12')
      .set('Cookie', cookie);
    expect(report.status).toBe(200);
    expect(report.body.data.report).toMatchObject({
      periodMonth: '2026-12',
      totalIncurred: '1200.00',
      totalPaidDuringMonth: '450.00',
      outstandingForPeriodExpenses: '750.00',
    });
    expect(report.body.data.report.categories).toEqual([
      expect.objectContaining({
        name: 'Equipment Repair',
        incurredAmount: '1200.00',
      }),
    ]);
  });

  it('stores receipt uploads privately and serves them only through the admin API', async () => {
    const admin = await createUser({ email: 'expense-receipt-admin@example.test' });
    const cookie = cookieFrom(await login(admin.email), 'messmate_access');
    const category = await ExpenseCategory.create({
      name: 'Other',
      key: 'other',
      isSystem: true,
    });
    const expense = await Expense.create({
      expenseId: 'EXP-RECEIPT-1',
      title: 'Receipt test',
      category: category._id,
      totalAmount: mongoose.Types.Decimal128.fromString('100.00'),
      expenseDate: new Date('2026-12-01T00:00:00.000Z'),
      createdBy: admin._id,
      updatedBy: admin._id,
    });
    const receiptBytes = Buffer.from('%PDF-1.4 test receipt');

    const uploaded = await request(app)
      .post(`/api/v1/expenses/${expense.id}/receipt`)
      .set('Cookie', cookie)
      .attach('receipt', receiptBytes, {
        filename: 'invoice.pdf',
        contentType: 'application/pdf',
      });
    expect(uploaded.status).toBe(200);
    expect(uploaded.body.data.expense.receipt).toMatchObject({
      originalName: 'invoice.pdf',
      mimeType: 'application/pdf',
    });

    const downloaded = await request(app)
      .get(`/api/v1/expenses/${expense.id}/receipt`)
      .set('Cookie', cookie);
    expect(downloaded.status).toBe(200);
    expect(downloaded.body).toEqual(receiptBytes);

    const resident = await createUser({
      email: 'expense-receipt-resident@example.test',
      role: 'resident',
    });
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');
    const forbidden = await request(app)
      .get(`/api/v1/expenses/${expense.id}/receipt`)
      .set('Cookie', residentCookie);
    expect(forbidden.status).toBe(403);

    const removed = await request(app)
      .delete(`/api/v1/expenses/${expense.id}/receipt`)
      .set('Cookie', cookie);
    expect(removed.status).toBe(200);
    const missingReceipt = await request(app)
      .get(`/api/v1/expenses/${expense.id}/receipt`)
      .set('Cookie', cookie);
    expect(missingReceipt.status).toBe(404);
  });

  it('rejects invalid amounts and restricts expense management to admins', async () => {
    const admin = await createUser({ email: 'expense-validation-admin@example.test' });
    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    const category = await ExpenseCategory.create({
      name: 'Other',
      key: 'other',
      isSystem: true,
    });

    const invalid = await request(app)
      .post('/api/v1/expenses')
      .set('Cookie', adminCookie)
      .send({
        title: 'Invalid amount',
        categoryId: category.id,
        totalAmount: '-10.00',
        expenseDate: '2026-12-01',
      });
    expect(invalid.status).toBe(400);

    const resident = await createUser({
      email: 'expense-validation-resident@example.test',
      role: 'resident',
    });
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');
    const forbidden = await request(app)
      .get('/api/v1/expenses')
      .set('Cookie', residentCookie);
    expect(forbidden.status).toBe(403);
  });
});
