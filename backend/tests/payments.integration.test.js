import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-that-is-long-enough-123';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-that-is-long-enough-456';

const [
  { default: mongoose },
  { default: app },
  { default: User },
  { default: RefreshSession },
  { default: Bill },
  { default: Payment },
  { default: PaymentAllocation },
  { default: Attendance },
  { default: request },
] = await Promise.all([
  import('mongoose'),
  import('../src/app.js'),
  import('../src/modules/auth/model.js'),
  import('../src/modules/auth/refreshSession.model.js'),
  import('../src/modules/payments/bill.model.js'),
  import('../src/modules/payments/payment.model.js'),
  import('../src/modules/payments/paymentAllocation.model.js'),
  import('../src/modules/attendance/model.js'),
  import('supertest'),
]);

const testUri =
  process.env.MONGODB_PAYMENT_TEST_URI ||
  'mongodb://127.0.0.1:27017/messmate_payment_test';
const password = 'correct-horse-battery-staple';

async function createUser(overrides = {}) {
  const bcrypt = (await import('bcrypt')).default;
  return User.create({
    fullName: 'Payment Resident',
    email: `payment-${Date.now()}-${Math.random()}@example.test`,
    passwordHash: await bcrypt.hash(password, 4),
    role: 'resident',
    status: 'ACTIVE',
    residentProfile: {
      monthlyRent: mongoose.Types.Decimal128.fromString('5000.00'),
    },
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
    Bill.init(),
    Payment.init(),
    PaymentAllocation.init(),
    Attendance.init(),
  ]);
});

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    RefreshSession.deleteMany({}),
    Bill.deleteMany({}),
    Payment.deleteMany({}),
    PaymentAllocation.deleteMany({}),
    Attendance.deleteMany({}),
  ]);
});

afterAll(async () => {
  await mongoose.disconnect();
});

describe('resident payment APIs', () => {
  it('summarizes only the signed-in resident’s outstanding confirmed bills', async () => {
    const admin = await createUser({ role: 'admin' });
    const owner = await createUser();
    const other = await createUser();
    const bill = (resident, periodMonth, balance, status = 'UNPAID') => ({
      resident: resident._id, periodMonth, periodStart: new Date(`${periodMonth}-01T00:00:00Z`), periodEnd: new Date(`${periodMonth}-28T00:00:00Z`), roomRent: '1000.00', messCharges: '0.00', guestMealCharges: '0.00', discount: '0.00', totalPayable: '1000.00', amountPaid: '0.00', outstandingBalance: balance, dueDate: new Date('2027-01-05T00:00:00Z'), status, generatedBy: admin._id,
    });
    await Bill.create([bill(owner, '2026-09', '123.45'), bill(owner, '2026-10', '200.55'), bill(owner, '2026-11', '100.00', 'DRAFT'), bill(other, '2026-09', '900.00')]);
    const ownerCookie = cookieFrom(await login(owner.email), 'messmate_access');
    const otherCookie = cookieFrom(await login(other.email), 'messmate_access');
    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    expect((await request(app).get('/api/v1/payments/bills/me/summary').set('Cookie', ownerCookie)).body.data.summary).toEqual({ outstandingBalance: '324.00', billCount: 2 });
    expect((await request(app).get('/api/v1/payments/bills/me/summary').set('Cookie', otherCookie)).body.data.summary).toEqual({ outstandingBalance: '900.00', billCount: 1 });
    expect((await request(app).get('/api/v1/payments/bills/me/summary').set('Cookie', adminCookie)).status).toBe(403);
    expect((await request(app).get('/api/v1/payments/bills/me/summary')).status).toBe(401);
  });
  it('restricts payment history and PDF receipts to the owner and administrators', async () => {
    const admin = await createUser({ role: 'admin', email: 'receipt-admin@example.test' });
    const resident = await createUser({ email: 'receipt-owner@example.test' });
    const other = await createUser({ email: 'receipt-other@example.test' });
    const payment = await Payment.create({ transactionId: 'PAY-RECEIPT-TEST', resident: resident._id, paymentDate: new Date('2026-12-12'), amount: '500.00', method: 'UPI', recordedBy: admin._id });
    const ownerCookie = cookieFrom(await login(resident.email), 'messmate_access');
    const otherCookie = cookieFrom(await login(other.email), 'messmate_access');
    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    const history = await request(app).get('/api/v1/payments/me').set('Cookie', ownerCookie);
    expect(history.status).toBe(200);
    expect(history.body.data.payments).toEqual([expect.objectContaining({ transactionId: 'PAY-RECEIPT-TEST', amount: '500.00' })]);
    const receipt = await request(app).get(`/api/v1/payments/${payment.id}/receipt`).set('Cookie', ownerCookie);
    expect(receipt.status).toBe(200);
    expect(receipt.headers['content-type']).toContain('application/pdf');
    expect((await request(app).get(`/api/v1/payments/${payment.id}/receipt`).set('Cookie', otherCookie)).status).toBe(404);
    expect((await request(app).get(`/api/v1/payments/${payment.id}/receipt`).set('Cookie', adminCookie)).status).toBe(200);
    expect((await request(app).get(`/api/v1/payments/${payment.id}/receipt`)).status).toBe(401);
    expect((await request(app).get('/api/v1/payments/me?residentId=012345678901234567890123').set('Cookie', ownerCookie)).status).toBe(400);
  });
  it('previews and confirms monthly bills from resident rent and attendance', async () => {
    const admin = await createUser({
      email: 'payment-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'payment-preview@example.test',
      residentProfile: {
        monthlyRent: mongoose.Types.Decimal128.fromString('5000.00'),
      },
    });
    await Attendance.create({
      resident: resident._id,
      meal: new mongoose.Types.ObjectId(),
      date: new Date('2026-12-05T00:00:00.000Z'),
      mealType: 'lunch',
      status: 'PRESENT',
    });

    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');
    const preview = await request(app)
      .post('/api/v1/payments/bills/preview')
      .set('Cookie', adminCookie)
      .send({
        periodMonth: '2026-12',
        messRatePerMeal: '50.00',
        dueDate: '2027-01-05',
        additionalCharges: [{ name: 'Laundry', amount: '500.00' }],
      });

    expect(preview.status).toBe(200);
    expect(preview.body.data.preview).toHaveLength(1);
    expect(preview.body.data.preview[0]).toMatchObject({
      residentId: resident.id,
      roomRent: '5000.00',
      messCharges: '50.00',
      guestMealCharges: '0.00',
      additionalCharges: '500.00',
      totalPayable: '5550.00',
    });

    const confirmed = await request(app)
      .post('/api/v1/payments/bills')
      .set('Cookie', adminCookie)
      .send({
        periodMonth: '2026-12',
        messRatePerMeal: '50.00',
        dueDate: '2027-01-05',
        additionalCharges: [{ name: 'Laundry', amount: '500.00' }],
      });
    expect(confirmed.status).toBe(201);
    expect(confirmed.body.data.bills).toHaveLength(1);
  });

  it('records partial payments and automatically allocates oldest due first', async () => {
    const admin = await createUser({
      email: 'payment-record-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'payment-partial@example.test',
    });

    const bill = await Bill.create({
      resident: resident._id,
      periodMonth: '2026-11',
      periodStart: new Date('2026-11-01T00:00:00.000Z'),
      periodEnd: new Date('2026-11-30T00:00:00.000Z'),
      roomRent: mongoose.Types.Decimal128.fromString('5000.00'),
      messCharges: mongoose.Types.Decimal128.fromString('1000.00'),
      guestMealCharges: mongoose.Types.Decimal128.fromString('0.00'),
      additionalCharges: [],
      discount: mongoose.Types.Decimal128.fromString('0.00'),
      totalPayable: mongoose.Types.Decimal128.fromString('6000.00'),
      amountPaid: mongoose.Types.Decimal128.fromString('0.00'),
      outstandingBalance: mongoose.Types.Decimal128.fromString('6000.00'),
      dueDate: new Date('2027-12-05T00:00:00.000Z'),
      status: 'UNPAID',
      generatedBy: admin._id,
    });
    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');

    const first = await request(app)
      .post('/api/v1/payments')
      .set('Cookie', adminCookie)
      .send({
        residentId: resident.id,
        amount: '3000.00',
        paymentDate: '2026-12-10',
        method: 'UPI',
        externalReference: 'UTR-1001',
      });
    expect(first.status).toBe(201);
    expect(first.body.data.allocations[0]).toMatchObject({
      billId: bill.id,
      amount: '3000.00',
    });

    const second = await request(app)
      .post('/api/v1/payments')
      .set('Cookie', adminCookie)
      .send({
        residentId: resident.id,
        amount: '2000.00',
        paymentDate: '2026-12-11',
        method: 'CASH',
      });
    expect(second.status).toBe(201);

    const refreshed = await Bill.findById(bill._id);
    expect(refreshed.amountPaid.toString()).toBe('5000.00');
    expect(refreshed.outstandingBalance.toString()).toBe('1000.00');
    expect(refreshed.status).toBe('PARTIALLY_PAID');

    const ownBills = await request(app)
      .get('/api/v1/payments/bills/me')
      .set('Cookie', cookieFrom(await login(resident.email), 'messmate_access'));
    expect(ownBills.status).toBe(200);
    expect(ownBills.body.data.bills[0]).toMatchObject({
      amountPaid: '5000.00',
      outstandingBalance: '1000.00',
      percentPaid: 83.33,
      status: 'PARTIALLY_PAID',
    });
  });

  it('supports manual allocations and prevents overpayment', async () => {
    const admin = await createUser({
      email: 'payment-allocation-admin@example.test',
      role: 'admin',
    });
    const resident = await createUser({
      email: 'payment-allocation@example.test',
    });
    const bill = await Bill.create({
      resident: resident._id,
      periodMonth: '2026-10',
      periodStart: new Date('2026-10-01T00:00:00.000Z'),
      periodEnd: new Date('2026-10-31T00:00:00.000Z'),
      roomRent: mongoose.Types.Decimal128.fromString('2000.00'),
      messCharges: mongoose.Types.Decimal128.fromString('0.00'),
      guestMealCharges: mongoose.Types.Decimal128.fromString('0.00'),
      additionalCharges: [],
      discount: mongoose.Types.Decimal128.fromString('0.00'),
      totalPayable: mongoose.Types.Decimal128.fromString('2000.00'),
      amountPaid: mongoose.Types.Decimal128.fromString('0.00'),
      outstandingBalance: mongoose.Types.Decimal128.fromString('2000.00'),
      dueDate: new Date('2026-11-05T00:00:00.000Z'),
      status: 'UNPAID',
      generatedBy: admin._id,
    });
    const adminCookie = cookieFrom(await login(admin.email), 'messmate_access');

    const allocated = await request(app)
      .post('/api/v1/payments')
      .set('Cookie', adminCookie)
      .send({
        residentId: resident.id,
        amount: '1500.00',
        paymentDate: '2026-12-12',
        method: 'BANK_TRANSFER',
        allocations: [{ billId: bill.id, amount: '1500.00' }],
      });
    expect(allocated.status).toBe(201);

    const over = await request(app)
      .post('/api/v1/payments')
      .set('Cookie', adminCookie)
      .send({
        residentId: resident.id,
        amount: '1000.00',
        paymentDate: '2026-12-12',
        method: 'CASH',
        allocations: [{ billId: bill.id, amount: '600.00' }],
      });
    expect(over.status).toBe(400);
  });

  it('restricts bill and payment operations to admins except own bill view', async () => {
    const resident = await createUser({
      email: 'payment-role@example.test',
    });
    const residentCookie = cookieFrom(await login(resident.email), 'messmate_access');

    const preview = await request(app)
      .post('/api/v1/payments/bills/preview')
      .set('Cookie', residentCookie)
      .send({ periodMonth: '2026-12', dueDate: '2027-01-05' });
    expect(preview.status).toBe(403);

    const own = await request(app)
      .get('/api/v1/payments/bills/me')
      .set('Cookie', residentCookie);
    expect(own.status).toBe(200);
  });
});
