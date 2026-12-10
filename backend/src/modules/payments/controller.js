import asyncHandler from '../../utils/asyncHandler.js';
import * as paymentService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const previewBills = asyncHandler(async (req, res) => {
  const preview = await paymentService.previewBills(req.body);
  return success(res, 'Monthly bills previewed successfully', { preview });
});

export const generateBills = asyncHandler(async (req, res) => {
  const bills = await paymentService.generateBills(req.body, req.user.id);
  return success(
    res,
    'Monthly bills generated successfully',
    { bills },
    null,
    201,
  );
});

export const listBills = asyncHandler(async (req, res) => {
  const result = await paymentService.listBills(req.validatedQuery);
  return success(
    res,
    'Bills retrieved successfully',
    { bills: result.bills },
    result.meta,
  );
});

export const listOwnBills = asyncHandler(async (req, res) => {
  const result = await paymentService.listOwnBills(
    req.user.id,
    req.validatedQuery,
  );
  return success(
    res,
    'Resident bills retrieved successfully',
    { bills: result.bills },
    result.meta,
  );
});

export const recordPayment = asyncHandler(async (req, res) => {
  const result = await paymentService.recordPayment(req.body, req.user.id);
  return success(
    res,
    'Payment recorded successfully',
    {
      payment: result.payment,
      allocations: result.allocations,
    },
    null,
    201,
  );
});

export const listPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.listPayments(req.validatedQuery);
  return success(
    res,
    'Payments retrieved successfully',
    { payments: result.payments },
    result.meta,
  );
});
