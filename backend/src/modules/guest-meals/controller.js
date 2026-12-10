import asyncHandler from '../../utils/asyncHandler.js';
import * as guestMealService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const getConfig = asyncHandler(async (_req, res) => {
  const config = await guestMealService.getActiveConfig();
  return success(res, 'Guest meal charges retrieved successfully', { config });
});

export const updateConfig = asyncHandler(async (req, res) => {
  const config = await guestMealService.updateConfig(req.body, req.user.id);
  return success(res, 'Guest meal charges updated successfully', { config });
});

export const createGuestMeal = asyncHandler(async (req, res) => {
  const guestMeal = await guestMealService.createGuestMeal(
    req.user.id,
    req.body,
  );
  return success(
    res,
    'Guest meal request submitted',
    { guestMeal },
    null,
    201,
  );
});

export const listOwnGuestMeals = asyncHandler(async (req, res) => {
  const result = await guestMealService.listOwnGuestMeals(
    req.user.id,
    req.validatedQuery,
  );
  return success(
    res,
    'Guest meal requests retrieved successfully',
    { guestMeals: result.guestMeals },
    result.meta,
  );
});

export const cancelGuestMeal = asyncHandler(async (req, res) => {
  const guestMeal = await guestMealService.cancelGuestMeal(
    req.params.guestMealId,
    req.user.id,
  );
  return success(res, 'Guest meal request cancelled', { guestMeal });
});

export const listGuestMeals = asyncHandler(async (req, res) => {
  const result = await guestMealService.listGuestMeals(req.validatedQuery);
  return success(
    res,
    'Guest meal requests retrieved successfully',
    { guestMeals: result.guestMeals },
    result.meta,
  );
});

export const approveGuestMeal = asyncHandler(async (req, res) => {
  const guestMeal = await guestMealService.approveGuestMeal(
    req.params.guestMealId,
    req.user.id,
  );
  return success(res, 'Guest meal request approved', { guestMeal });
});

export const rejectGuestMeal = asyncHandler(async (req, res) => {
  const guestMeal = await guestMealService.rejectGuestMeal(
    req.params.guestMealId,
    req.body.reason,
    req.user.id,
  );
  return success(res, 'Guest meal request rejected', { guestMeal });
});

export const getDailyCounts = asyncHandler(async (req, res) => {
  const counts = await guestMealService.getDailyCounts(req.validatedQuery);
  return success(res, 'Daily guest meal counts retrieved successfully', counts);
});

export const getReport = asyncHandler(async (req, res) => {
  const report = await guestMealService.getReport(req.validatedQuery);
  return success(res, 'Guest meal report generated successfully', { report });
});
