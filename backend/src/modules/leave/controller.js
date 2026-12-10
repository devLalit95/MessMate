import asyncHandler from '../../utils/asyncHandler.js';
import * as leaveService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const createLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.createLeave(req.user.id, req.body);
  return success(res, 'Leave application submitted', { leave }, null, 201);
});

export const listOwnLeaves = asyncHandler(async (req, res) => {
  const result = await leaveService.listOwnLeaves(
    req.user.id,
    req.validatedQuery,
  );
  return success(
    res,
    'Leave applications retrieved successfully',
    { leaves: result.leaves },
    result.meta,
  );
});

export const listLeaves = asyncHandler(async (req, res) => {
  const result = await leaveService.listLeaves(req.validatedQuery);
  return success(
    res,
    'Leave applications retrieved successfully',
    { leaves: result.leaves },
    result.meta,
  );
});

export const approveLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.approveLeave(
    req.params.leaveId,
    req.user.id,
  );
  return success(res, 'Leave application approved', { leave });
});

export const rejectLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.rejectLeave(
    req.params.leaveId,
    req.body.reason,
    req.user.id,
  );
  return success(res, 'Leave application rejected', { leave });
});

export const cancelLeave = asyncHandler(async (req, res) => {
  const leave = await leaveService.cancelLeave(
    req.params.leaveId,
    req.user.id,
  );
  return success(res, 'Leave application cancelled', { leave });
});
