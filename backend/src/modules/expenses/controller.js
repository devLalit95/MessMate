import asyncHandler from '../../utils/asyncHandler.js';
import AppError from '../../utils/AppError.js';
import * as expenseService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const listCategories = asyncHandler(async (_req, res) => {
  const categories = await expenseService.listCategories();
  return success(res, 'Expense categories retrieved successfully', { categories });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await expenseService.createCategory(
    req.body.name,
    req.user.id,
  );
  return success(
    res,
    'Expense category created successfully',
    { category },
    null,
    201,
  );
});

export const createExpense = asyncHandler(async (req, res) => {
  const expense = await expenseService.createExpense(req.body, req.user.id);
  return success(res, 'Expense created successfully', { expense }, null, 201);
});

export const listExpenses = asyncHandler(async (req, res) => {
  const result = await expenseService.listExpenses(req.validatedQuery);
  return success(
    res,
    'Expenses retrieved successfully',
    { expenses: result.expenses },
    result.meta,
  );
});

export const getExpense = asyncHandler(async (req, res) => {
  const result = await expenseService.getExpenseDetails(req.params.expenseId);
  return success(res, 'Expense retrieved successfully', result);
});

export const listExpensePayments = asyncHandler(async (req, res) => {
  const payments = await expenseService.listExpensePayments(req.params.expenseId);
  return success(res, 'Expense payments retrieved successfully', { payments });
});

export const updateExpense = asyncHandler(async (req, res) => {
  const expense = await expenseService.updateExpense(
    req.params.expenseId,
    req.body,
    req.user.id,
  );
  return success(res, 'Expense updated successfully', { expense });
});

export const recordExpensePayment = asyncHandler(async (req, res) => {
  const result = await expenseService.recordExpensePayment(
    req.params.expenseId,
    req.body,
    req.user.id,
  );
  return success(
    res,
    'Expense payment recorded successfully',
    result,
    null,
    201,
  );
});

export const monthlyReport = asyncHandler(async (req, res) => {
  const report = await expenseService.monthlyReport(
    req.validatedQuery.periodMonth,
  );
  return success(res, 'Monthly expense report retrieved successfully', { report });
});

export const uploadReceipt = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new AppError('Receipt file is required', 400);
  }
  const expense = await expenseService.attachReceipt(
    req.params.expenseId,
    req.file,
    req.user.id,
  );
  return success(res, 'Expense receipt uploaded successfully', { expense });
});

export const downloadReceipt = asyncHandler(async (req, res, next) => {
  const receipt = await expenseService.getReceipt(req.params.expenseId);
  res.type(receipt.mimeType);
  return res.download(receipt.path, receipt.originalName, (error) => {
    if (error) {
      return next(error);
    }
    return undefined;
  });
});

export const deleteReceipt = asyncHandler(async (req, res) => {
  const expense = await expenseService.removeReceipt(
    req.params.expenseId,
    req.user.id,
  );
  return success(res, 'Expense receipt removed successfully', { expense });
});

export const handleUploadError = (error, _req, _res, next) => {
  if (error?.name === 'MulterError') {
    return next(new AppError(error.message, 400));
  }
  return next(error);
};
