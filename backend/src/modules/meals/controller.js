import asyncHandler from '../../utils/asyncHandler.js';
import * as mealService from './service.js';

function success(res, message, data, meta = null, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta,
  });
}

export const createMeal = asyncHandler(async (req, res) => {
  const meal = await mealService.createMeal(req.body, req.user.id);
  return success(res, 'Meal created successfully', { meal }, null, 201);
});

export const listMeals = asyncHandler(async (req, res) => {
  const result = await mealService.listMeals(
    req.validatedQuery,
    req.user.role,
  );
  return success(
    res,
    'Meals retrieved successfully',
    { meals: result.meals },
    result.meta,
  );
});

export const getMeal = asyncHandler(async (req, res) => {
  const meal = await mealService.getMeal(
    req.params.mealId,
    req.user.role,
  );
  return success(res, 'Meal retrieved successfully', { meal });
});

export const updateMeal = asyncHandler(async (req, res) => {
  const meal = await mealService.updateMeal(
    req.params.mealId,
    req.body,
    req.user.id,
  );
  return success(res, 'Meal updated successfully', { meal });
});
