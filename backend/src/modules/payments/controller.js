import asyncHandler from '../../utils/asyncHandler.js';
import * as paymentService from './service.js';
import PDFDocument from 'pdfkit';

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

export const getOwnBalanceSummary = asyncHandler(async (req, res) => {
  const summary = await paymentService.getOwnBalanceSummary(req.user.id);
  return success(res, 'Resident balance retrieved successfully', { summary });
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

export const listOwnPayments = asyncHandler(async (req, res) => {
  const result = await paymentService.listPayments({ ...req.validatedQuery, residentId: req.user.id });
  return success(res, 'Resident payments retrieved successfully', { payments: result.payments }, result.meta);
});

export const downloadReceipt = asyncHandler(async (req, res) => {
  const { payment, allocations } = await paymentService.getReceipt(req.params.paymentId, req.user);
  res.attachment(`receipt-${payment.transactionId}.pdf`);
  res.type('application/pdf');
  const document = new PDFDocument({ margin: 48 });
  document.on('error', (error) => res.destroy(error));
  document.pipe(res);
  document.fontSize(20).text('MessMate payment receipt');
  document.moveDown().fontSize(11).text(`Transaction: ${payment.transactionId}`);
  document.text(`Resident: ${payment.residentName || 'Resident'}`);
  document.text(`Payment date: ${payment.paymentDate}`);
  document.text(`Method: ${payment.method}`);
  document.text(`Amount: INR ${payment.amount}`);
  if (payment.externalReference) document.text(`Reference: ${payment.externalReference}`);
  document.moveDown().text('Allocations');
  allocations.forEach((allocation) => document.text(`${allocation.periodMonth}: INR ${allocation.amount}`));
  document.end();
});
