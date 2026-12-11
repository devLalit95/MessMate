import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import Decimal from 'decimal.js';
import User from '../auth/model.js';
import Attendance from '../attendance/model.js';
import Meal from '../meals/model.js';
import Leave from '../leave/model.js';
import GuestMeal from '../guest-meals/model.js';
import Complaint from '../complaints/model.js';
import Bill from '../payments/bill.model.js';
import Payment from '../payments/payment.model.js';
import Expense from '../expenses/expense.model.js';
import ExpensePayment from '../expenses/expensePayment.model.js';
import AppError from '../../utils/AppError.js';

const money = (value) => new Decimal(value?.toString() || 0).toFixed(2);
const dateAt = (value) => new Date(`${value}T00:00:00.000Z`);
function monthBounds(periodMonth) {
  const [year, month] = periodMonth.split('-').map(Number);
  return { start: new Date(Date.UTC(year, month - 1, 1)), end: new Date(Date.UTC(year, month, 1)) };
}
function currentMonth() { return new Date().toISOString().slice(0, 7); }
function sum(items, field) { return items.reduce((total, item) => total.plus(item[field]?.toString() || 0), new Decimal(0)); }
function dateRange(filters) {
  const query = {};
  if (filters.dateFrom || filters.dateTo) {
    query.$gte = filters.dateFrom ? dateAt(filters.dateFrom) : new Date(0);
    query.$lt = filters.dateTo ? new Date(Date.parse(`${filters.dateTo}T00:00:00.000Z`) + 86400000) : new Date('9999-12-31');
  }
  return Object.keys(query).length ? query : undefined;
}

export async function getDashboard({ periodMonth = currentMonth(), date = new Date().toISOString().slice(0, 10) }) {
  const { start, end } = monthBounds(periodMonth);
  const dayStart = dateAt(date);
  const dayEnd = new Date(dayStart.getTime() + 86400000);
  const [totalResidents, activeResidents, scheduledMeals, attendance, pendingLeaves, pendingComplaints, bills, payments, expenses, expensePayments, billBalances, allExpenses, residentsOnLeave] = await Promise.all([
    User.countDocuments({ role: 'resident' }),
    User.countDocuments({ role: 'resident', status: 'ACTIVE' }),
    Meal.countDocuments({ date: { $gte: dayStart, $lt: dayEnd }, status: 'PUBLISHED' }),
    Attendance.countDocuments({ date: { $gte: dayStart, $lt: dayEnd }, status: 'PRESENT' }),
    Leave.countDocuments({ status: 'PENDING' }),
    Complaint.countDocuments({ status: { $in: ['SUBMITTED', 'UNDER_REVIEW', 'IN_PROGRESS'] } }),
    Bill.find({ periodMonth, status: { $ne: 'DRAFT' } }).lean(),
    Payment.find({ paymentDate: { $gte: start, $lt: end } }).lean(),
    Expense.find({ expenseDate: { $gte: start, $lt: end } }).populate('category', 'name').lean(),
    ExpensePayment.find({ paymentDate: { $gte: start, $lt: end } }).lean(),
    Bill.aggregate([
      { $match: { status: { $ne: 'DRAFT' }, outstandingBalance: { $gt: 0 } } },
      { $group: { _id: null, total: { $sum: '$outstandingBalance' }, count: { $sum: 1 } } },
    ]),
    Expense.find().select('totalAmount').lean(),
    Leave.distinct('resident', { status: 'APPROVED', startDate: { $lt: dayEnd }, endDate: { $gte: dayStart } }),
  ]);
  const incurred = sum(expenses, 'totalAmount');
  const expensePaid = sum(expensePayments, 'amount');
  const expenseIds = allExpenses.map((expense) => expense._id);
  const allExpensePayments = expenseIds.length ? await ExpensePayment.aggregate([{ $match: { expense: { $in: expenseIds } } }, { $group: { _id: '$expense', amount: { $sum: '$amount' } } }]) : [];
  const paidByExpense = new Map(allExpensePayments.map((item) => [item._id.toString(), new Decimal(item.amount.toString())]));
  const payable = sum(bills, 'totalPayable');
  const received = sum(payments, 'amount');
  const outstanding = billBalances[0]?.total || 0;
  const supplierPayable = allExpenses.reduce((total, expense) => total.plus(Decimal.max(new Decimal(expense.totalAmount.toString()).minus(paidByExpense.get(expense._id.toString()) || 0), 0)), new Decimal(0));
  const activeOnLeave = residentsOnLeave.length ? await User.countDocuments({ _id: { $in: residentsOnLeave }, role: 'resident', status: 'ACTIVE' }) : 0;
  const byCategory = new Map();
  expenses.forEach((expense) => {
    const name = expense.category?.name || 'Uncategorized';
    byCategory.set(name, (byCategory.get(name) || new Decimal(0)).plus(expense.totalAmount.toString()));
  });
  const sixMonths = Array.from({ length: 6 }, (_, index) => {
    const cursor = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() - (5 - index), 1));
    return { periodMonth: cursor.toISOString().slice(0, 7), start: cursor, end: new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1)) };
  });
  const [trendExpenses, trendBills, residentCollections] = await Promise.all([
    Expense.find({ expenseDate: { $gte: sixMonths[0].start, $lt: end } }).lean(),
    Bill.find({ periodMonth: { $in: sixMonths.map((item) => item.periodMonth) }, status: { $ne: 'DRAFT' } }).lean(),
    Payment.aggregate([{ $match: { paymentDate: { $gte: start, $lt: end } } }, { $group: { _id: '$resident', amount: { $sum: '$amount' } } }, { $sort: { amount: -1 } }, { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'resident' } }, { $unwind: '$resident' }]),
  ]);
  const trend = sixMonths.map((item) => ({ periodMonth: item.periodMonth, chargesGenerated: money(sum(trendBills.filter((bill) => bill.periodMonth === item.periodMonth), 'totalPayable')), expensesIncurred: money(sum(trendExpenses.filter((expense) => expense.expenseDate >= item.start && expense.expenseDate < item.end), 'totalAmount')) }));
  return {
    periodMonth, date,
    statistics: { totalResidents, activeResidents, expectedMeals: (activeResidents - activeOnLeave) * scheduledMeals, mealAttendance: attendance, pendingPayments: billBalances[0]?.count || 0, monthlyChargesGenerated: money(payable), totalPaymentsReceived: money(received), monthlyExpenses: money(incurred), pendingExpensePayments: money(supplierPayable), pendingComplaints, pendingLeaveRequests: pendingLeaves },
    financial: { chargesGenerated: money(payable), actualPaymentsReceived: money(received), expensesIncurred: money(incurred), actualExpensesPaid: money(expensePaid), outstandingResidentDues: money(outstanding), pendingSupplierPayables: money(supplierPayable) },
    analytics: { monthlyChargesVsExpenses: trend, expenseTrend: trend, expensesByCategory: [...byCategory].map(([category, amount]) => ({ category, amount: money(amount) })).sort((a, b) => Number(b.amount) - Number(a.amount)), residentPaymentCollection: residentCollections.map((item) => ({ residentName: item.resident.fullName, amount: money(item.amount) })) },
  };
}

const definitions = {
  residents: { model: User, query: (range) => ({ role: 'resident', ...(range ? { createdAt: range } : {}) }), columns: ['Name', 'Email', 'Status', 'Room'], row: (x) => [x.fullName, x.email, x.status, x.residentProfile?.roomNumber || ''] },
  attendance: { model: Attendance, query: (range) => range ? { date: range } : {}, columns: ['Date', 'Meal', 'Status'], row: (x) => [x.date.toISOString().slice(0, 10), x.mealType, x.status] },
  leaves: { model: Leave, query: (range) => range ? { startDate: range } : {}, columns: ['Start date', 'End date', 'Status', 'Reason'], row: (x) => [x.startDate.toISOString().slice(0, 10), x.endDate.toISOString().slice(0, 10), x.status, x.reason] },
  'guest-meals': { model: GuestMeal, query: (range) => range ? { date: range } : {}, columns: ['Date', 'Meal', 'Guests', 'Status', 'Charge'], row: (x) => [x.date.toISOString().slice(0, 10), x.mealType, x.guestCount, x.status, money(x.totalCharge)] },
  complaints: { model: Complaint, query: (range) => range ? { createdAt: range } : {}, columns: ['ID', 'Category', 'Status', 'Priority', 'Created'], row: (x) => [x.complaintId, x.category, x.status, x.priority, x.createdAt.toISOString().slice(0, 10)] },
  payments: { model: Payment, query: (range) => range ? { paymentDate: range } : {}, columns: ['Transaction', 'Date', 'Method', 'Amount'], row: (x) => [x.transactionId, x.paymentDate.toISOString().slice(0, 10), x.method, money(x.amount)] },
  expenses: { model: Expense, query: (range) => range ? { expenseDate: range } : {}, columns: ['ID', 'Title', 'Date', 'Vendor', 'Amount'], row: (x) => [x.expenseId, x.title, x.expenseDate.toISOString().slice(0, 10), x.vendor || '', money(x.totalAmount)] },
};

export async function getReport(type, filters) {
  const definition = definitions[type];
  const records = await definition.model.find(definition.query(dateRange(filters))).sort({ createdAt: -1, _id: -1 }).limit(1001).lean();
  if (records.length > 1000) throw new AppError('Report exceeds 1,000 records; narrow the date range', 413);
  return { title: `${type.replaceAll('-', ' ')} report`, columns: definition.columns, rows: records.map(definition.row) };
}

export async function xlsxReport(report) {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet('Report');
  sheet.addRow(report.columns); report.rows.forEach((row) => sheet.addRow(row)); sheet.getRow(1).font = { bold: true };
  sheet.columns.forEach((column) => { column.width = 20; });
  return workbook.xlsx.writeBuffer();
}
export function pdfReport(report) {
  return new Promise((resolve) => { const document = new PDFDocument({ margin: 36, size: 'A4' }); const chunks = []; document.on('data', (chunk) => chunks.push(chunk)); document.on('end', () => resolve(Buffer.concat(chunks))); document.fontSize(16).text(report.title); document.moveDown(); document.fontSize(8).text(report.columns.join(' | ')); document.moveDown(0.5); report.rows.forEach((row) => document.text(row.join(' | '))); document.end(); });
}
