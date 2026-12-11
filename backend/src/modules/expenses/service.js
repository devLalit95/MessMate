import crypto from 'node:crypto';
import { mkdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import Decimal from 'decimal.js';
import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import logger from '../../utils/logger.js';
import Expense from './expense.model.js';
import ExpenseCategory from './expenseCategory.model.js';
import ExpensePayment from './expensePayment.model.js';

const DEFAULT_CATEGORIES = [
  'Grocery',
  'Vegetables',
  'Dairy',
  'Gas/Fuel',
  'Electricity',
  'Water',
  'Maintenance',
  'Cleaning',
  'Staff Salary',
  'Internet',
  'Other',
];

export const expenseUploadDirectory = path.resolve(
  process.env.EXPENSE_UPLOAD_DIR ||
    path.join(process.cwd(), 'storage', 'private', 'expenses'),
);

function decimal(value) {
  return mongoose.Types.Decimal128.fromString(new Decimal(value).toFixed(2));
}

function decimalText(value) {
  return value ? new Decimal(value.toString()).toFixed(2) : '0.00';
}

function dateValue(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function monthBounds(periodMonth) {
  if (!/^\d{4}-\d{2}$/.test(periodMonth)) {
    throw new AppError('Period month must use YYYY-MM format', 400);
  }
  const [year, month] = periodMonth.split('-').map(Number);
  const start = new Date(Date.UTC(year, month - 1, 1));
  const end = new Date(Date.UTC(year, month, 1));
  if (start.getUTCMonth() !== month - 1) {
    throw new AppError('Invalid period month', 400);
  }
  return { start, end };
}

function validId(id, label) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(`${label} not found`, 404);
  }
}

async function ensureDefaultCategories() {
  await Promise.all(
    DEFAULT_CATEGORIES.map((name) =>
      ExpenseCategory.updateOne(
        { key: name.toLowerCase() },
        { $setOnInsert: { name, key: name.toLowerCase(), isSystem: true } },
        { upsert: true },
      ),
    ),
  );
}

async function findCategory(categoryId) {
  validId(categoryId, 'Expense category');
  const category = await ExpenseCategory.findOne({
    _id: categoryId,
    isActive: true,
  });
  if (!category) {
    throw new AppError('Expense category not found', 404);
  }
  return category;
}

async function paymentTotals(expenseIds) {
  if (expenseIds.length === 0) {
    return new Map();
  }
  const totals = await ExpensePayment.aggregate([
    { $match: { expense: { $in: expenseIds } } },
    { $group: { _id: '$expense', total: { $sum: '$amount' } } },
  ]);
  return new Map(
    totals.map((item) => [item._id.toString(), new Decimal(item.total.toString())]),
  );
}

function paymentStatus(total, paid) {
  if (paid.gte(total)) {
    return 'PAID';
  }
  return paid.gt(0) ? 'PARTIALLY_PAID' : 'UNPAID';
}

function formatReceipt(receipt) {
  if (!receipt) {
    return null;
  }
  return {
    originalName: receipt.originalName,
    mimeType: receipt.mimeType,
    size: receipt.size,
    uploadedAt: receipt.uploadedAt,
  };
}

function formatExpense(expense, paidAmount = new Decimal(0)) {
  const category =
    expense.category && typeof expense.category === 'object'
      ? expense.category
      : null;
  const total = new Decimal(decimalText(expense.totalAmount));
  const paid = Decimal.min(paidAmount, total);
  return {
    id: expense.id,
    expenseId: expense.expenseId,
    title: expense.title,
    category: category
      ? { id: category.id, name: category.name }
      : { id: expense.category?.toString() },
    description: expense.description,
    incurredAmount: total.toFixed(2),
    amountPaid: paid.toFixed(2),
    remainingAmount: Decimal.max(total.minus(paid), 0).toFixed(2),
    percentPaid: total.gt(0) ? paid.div(total).mul(100).toDecimalPlaces(2).toNumber() : 0,
    paymentStatus: paymentStatus(total, paid),
    expenseDate: expense.expenseDate.toISOString().slice(0, 10),
    vendor: expense.vendor,
    receipt: formatReceipt(expense.receipt),
    createdBy: expense.createdBy?.toString(),
    updatedBy: expense.updatedBy?.toString(),
    auditHistory: expense.auditHistory || [],
    createdAt: expense.createdAt,
    updatedAt: expense.updatedAt,
  };
}

function formatExpensePayment(payment) {
  return {
    id: payment.id,
    paymentId: payment.paymentId,
    expenseId: payment.expense?.toString(),
    amount: decimalText(payment.amount),
    paymentDate: payment.paymentDate.toISOString().slice(0, 10),
    method: payment.method,
    reference: payment.reference,
    notes: payment.notes,
    recordedBy: payment.recordedBy?.toString(),
    createdAt: payment.createdAt,
  };
}

async function getExpense(expenseId) {
  validId(expenseId, 'Expense');
  const expense = await Expense.findById(expenseId).populate('category');
  if (!expense) {
    throw new AppError('Expense not found', 404);
  }
  return expense;
}

export async function listCategories() {
  await ensureDefaultCategories();
  const categories = await ExpenseCategory.find({ isActive: true })
    .sort({ name: 1 })
    .lean();
  return categories.map((category) => ({
    id: category._id.toString(),
    name: category.name,
    isSystem: category.isSystem,
  }));
}

export async function createCategory(name, adminId) {
  const trimmedName = name.trim();
  const key = trimmedName.toLowerCase();
  try {
    const category = await ExpenseCategory.create({
      name: trimmedName,
      key,
      isSystem: false,
      createdBy: adminId,
    });
    return { id: category.id, name: category.name, isSystem: category.isSystem };
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError('An expense category with this name already exists', 409);
    }
    throw error;
  }
}

export async function createExpense(input, adminId) {
  const category = await findCategory(input.categoryId);
  const expense = await Expense.create({
    expenseId: `EXP-${crypto.randomUUID()}`,
    title: input.title,
    category: category._id,
    description: input.description,
    totalAmount: decimal(input.totalAmount),
    expenseDate: dateValue(input.expenseDate),
    vendor: input.vendor,
    createdBy: adminId,
    updatedBy: adminId,
  });
  await expense.populate('category');
  return formatExpense(expense);
}

export async function updateExpense(expenseId, input, adminId) {
  const expense = await getExpense(expenseId);
  const paidTotals = await paymentTotals([expense._id]);
  const amountPaid = paidTotals.get(expense.id) || new Decimal(0);
  const changes = [];

  if (input.totalAmount !== undefined) {
    const nextAmount = new Decimal(input.totalAmount);
    if (nextAmount.lt(amountPaid)) {
      throw new AppError('Expense total cannot be less than the amount already paid', 400);
    }
  }
  if (input.categoryId !== undefined) {
    const category = await findCategory(input.categoryId);
    if (category.id !== expense.category.id) {
      changes.push({
        field: 'category',
        from: expense.category.name,
        to: category.name,
      });
      expense.category = category._id;
    }
  }
  for (const field of ['title', 'description', 'vendor']) {
    if (input[field] !== undefined) {
      const nextValue = input[field] || '';
      const previousValue = expense[field] || '';
      if (nextValue !== previousValue) {
        changes.push({ field, from: String(previousValue), to: String(nextValue) });
        expense[field] = nextValue || undefined;
      }
    }
  }
  if (input.totalAmount !== undefined) {
    const previousValue = decimalText(expense.totalAmount);
    if (input.totalAmount !== previousValue) {
      changes.push({
        field: 'totalAmount',
        from: previousValue,
        to: input.totalAmount,
      });
      expense.totalAmount = decimal(input.totalAmount);
    }
  }
  if (input.expenseDate !== undefined) {
    const previousValue = expense.expenseDate.toISOString().slice(0, 10);
    if (input.expenseDate !== previousValue) {
      changes.push({
        field: 'expenseDate',
        from: previousValue,
        to: input.expenseDate,
      });
      expense.expenseDate = dateValue(input.expenseDate);
    }
  }
  if (changes.length > 0) {
    expense.auditHistory.push({
      action: 'UPDATED',
      changes,
      changedBy: adminId,
      changedAt: new Date(),
    });
    expense.updatedBy = adminId;
    await expense.save();
    await expense.populate('category');
  }
  return formatExpense(expense, amountPaid);
}

export async function listExpenses(filters) {
  const query = {};
  if (filters.categoryId) {
    validId(filters.categoryId, 'Expense category');
    query.category = filters.categoryId;
  }
  if (filters.periodMonth) {
    const { start, end } = monthBounds(filters.periodMonth);
    query.expenseDate = { $gte: start, $lt: end };
  } else if (filters.dateFrom || filters.dateTo) {
    query.expenseDate = {};
    if (filters.dateFrom) {
      query.expenseDate.$gte = dateValue(filters.dateFrom);
    }
    if (filters.dateTo) {
      const end = dateValue(filters.dateTo);
      end.setUTCDate(end.getUTCDate() + 1);
      query.expenseDate.$lt = end;
    }
  }

  const skip = (filters.page - 1) * filters.limit;
  const [records, total] = await Promise.all([
    Expense.find(query)
      .populate('category')
      .sort({ expenseDate: -1, createdAt: -1 })
      .skip(skip)
      .limit(filters.limit),
    Expense.countDocuments(query),
  ]);
  const totals = await paymentTotals(records.map((record) => record._id));
  return {
    expenses: records.map((expense) =>
      formatExpense(expense, totals.get(expense.id) || new Decimal(0)),
    ),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getExpenseDetails(expenseId) {
  const expense = await getExpense(expenseId);
  const [totals, payments] = await Promise.all([
    paymentTotals([expense._id]),
    ExpensePayment.find({ expense: expense._id }).sort({
      paymentDate: -1,
      createdAt: -1,
    }),
  ]);
  return {
    expense: formatExpense(expense, totals.get(expense.id) || new Decimal(0)),
    payments: payments.map(formatExpensePayment),
  };
}

export async function listExpensePayments(expenseId) {
  const expense = await getExpense(expenseId);
  const payments = await ExpensePayment.find({ expense: expense._id }).sort({
    paymentDate: -1,
    createdAt: -1,
  });
  return payments.map(formatExpensePayment);
}

export async function recordExpensePayment(expenseId, input, adminId) {
  const expense = await getExpense(expenseId);
  const totals = await paymentTotals([expense._id]);
  const amountPaid = totals.get(expense.id) || new Decimal(0);
  const paymentAmount = new Decimal(input.amount);
  const totalAmount = new Decimal(decimalText(expense.totalAmount));
  if (amountPaid.plus(paymentAmount).gt(totalAmount)) {
    throw new AppError('Payment exceeds the remaining expense balance', 400);
  }

  await ExpensePayment.create({
    paymentId: `EXPPAY-${crypto.randomUUID()}`,
    expense: expense._id,
    amount: decimal(paymentAmount),
    paymentDate: dateValue(input.paymentDate),
    method: input.method,
    reference: input.reference,
    notes: input.notes,
    recordedBy: adminId,
  });
  return getExpenseDetails(expenseId);
}

export async function monthlyReport(periodMonth) {
  const { start, end } = monthBounds(periodMonth);
  const [expenses, payments] = await Promise.all([
    Expense.find({ expenseDate: { $gte: start, $lt: end } })
      .populate('category')
      .sort({ expenseDate: 1 }),
    ExpensePayment.find({ paymentDate: { $gte: start, $lt: end } }),
  ]);
  const totals = await paymentTotals(expenses.map((expense) => expense._id));

  const categoryMap = new Map();
  let totalIncurred = new Decimal(0);
  let outstandingForPeriodExpenses = new Decimal(0);
  for (const expense of expenses) {
    const amount = new Decimal(decimalText(expense.totalAmount));
    const paid = Decimal.min(
      totals.get(expense.id) || new Decimal(0),
      amount,
    );
    totalIncurred = totalIncurred.plus(amount);
    outstandingForPeriodExpenses = outstandingForPeriodExpenses.plus(
      Decimal.max(amount.minus(paid), 0),
    );
    const name = expense.category?.name || 'Unknown';
    const category = categoryMap.get(name) || new Decimal(0);
    categoryMap.set(name, category.plus(amount));
  }
  const totalPaidDuringMonth = payments.reduce(
    (sum, payment) => sum.plus(payment.amount.toString()),
    new Decimal(0),
  );
  return {
    periodMonth,
    totalIncurred: totalIncurred.toFixed(2),
    totalPaidDuringMonth: totalPaidDuringMonth.toFixed(2),
    outstandingForPeriodExpenses: outstandingForPeriodExpenses.toFixed(2),
    expenseCount: expenses.length,
    paymentCount: payments.length,
    categories: [...categoryMap.entries()]
      .map(([name, amount]) => ({
        name,
        incurredAmount: amount.toFixed(2),
      }))
      .sort((left, right) => left.name.localeCompare(right.name)),
  };
}

export async function attachReceipt(expenseId, file, adminId) {
  const expense = await getExpense(expenseId);
  const previousStorageKey = expense.receipt?.storageKey;
  const originalName = path.basename(file.originalname).slice(0, 255);
  expense.receipt = {
    storageKey: file.filename,
    originalName,
    mimeType: file.mimetype,
    size: file.size,
    uploadedAt: new Date(),
  };
  expense.auditHistory.push({
    action: 'RECEIPT_ADDED',
    changes: [],
    changedBy: adminId,
  });
  expense.updatedBy = adminId;
  try {
    await expense.save();
  } catch (error) {
    try {
      await unlink(file.path);
    } catch (cleanupError) {
      if (cleanupError.code !== 'ENOENT') {
        logger.error('Failed to remove unattached expense receipt', {
          path: file.path,
          error: cleanupError.message,
        });
      }
    }
    throw error;
  }
  if (previousStorageKey) {
    await unlink(path.join(expenseUploadDirectory, previousStorageKey)).catch((error) => {
      if (error.code !== 'ENOENT') {
        logger.error('Failed to remove replaced expense receipt', {
          path: path.join(expenseUploadDirectory, previousStorageKey),
          error: error.message,
        });
      }
    });
  }
  await expense.populate('category');
  const totals = await paymentTotals([expense._id]);
  return formatExpense(expense, totals.get(expense.id) || new Decimal(0));
}

export async function getReceipt(expenseId) {
  const expense = await getExpense(expenseId);
  if (!expense.receipt) {
    throw new AppError('Receipt not found', 404);
  }
  return {
    path: path.join(expenseUploadDirectory, expense.receipt.storageKey),
    originalName: expense.receipt.originalName,
    mimeType: expense.receipt.mimeType,
  };
}

export async function removeReceipt(expenseId, adminId) {
  const expense = await getExpense(expenseId);
  if (!expense.receipt) {
    throw new AppError('Receipt not found', 404);
  }
  const storageKey = expense.receipt.storageKey;
  expense.receipt = undefined;
  expense.auditHistory.push({
    action: 'RECEIPT_REMOVED',
    changes: [],
    changedBy: adminId,
  });
  expense.updatedBy = adminId;
  await expense.save();
  await unlink(path.join(expenseUploadDirectory, storageKey)).catch((error) => {
    if (error.code !== 'ENOENT') {
      logger.error('Failed to remove deleted expense receipt', {
        path: path.join(expenseUploadDirectory, storageKey),
        error: error.message,
      });
    }
  });
  await expense.populate('category');
  const totals = await paymentTotals([expense._id]);
  return formatExpense(expense, totals.get(expense.id) || new Decimal(0));
}

export async function ensureUploadDirectory() {
  await mkdir(expenseUploadDirectory, { recursive: true });
}
