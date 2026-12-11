import mongoose from 'mongoose';
import AppError from '../../utils/AppError.js';
import { notifyActiveResidents } from '../notifications/service.js';
import Meal from './model.js';
import { attendanceCutoff } from '../attendance/cutoff.js';

function dateValue(value) {
  return new Date(`${value}T00:00:00.000Z`);
}

function formatMeal(meal) {
  return {
    id: meal.id,
    date: meal.date.toISOString().slice(0, 10),
    mealType: meal.mealType,
    menuItems: meal.menuItems,
    startTime: meal.startTime,
    attendanceCutoff: attendanceCutoff(meal).toISOString(),
    endTime: meal.endTime,
    description: meal.description,
    status: meal.status,
    publishedAt: meal.publishedAt,
    createdAt: meal.createdAt,
    updatedAt: meal.updatedAt,
  };
}

function validId(mealId) {
  if (!mongoose.isValidObjectId(mealId)) {
    throw new AppError('Meal not found', 404);
  }
}

export async function createMeal(input, userId) {
  try {
    const meal = await Meal.create({
      ...input,
      date: dateValue(input.date),
      description: input.description || undefined,
      status: input.status || 'DRAFT',
      publishedAt: input.status === 'PUBLISHED' ? new Date() : undefined,
      createdBy: userId,
      updatedBy: userId,
    });
    if (meal.status === 'PUBLISHED') {
      await notifyActiveResidents({
        type: 'MENU_CHANGE',
        title: `Menu published for ${meal.date.toISOString().slice(0, 10)} (${meal.mealType})`,
        message: `${meal.mealType} menu (${meal.startTime}–${meal.endTime}): ${meal.menuItems.join(', ')}.`,
        referenceId: meal.id,
        referenceModel: 'Meal',
        createdBy: userId,
      });
    }
    return formatMeal(meal);
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        'A meal schedule already exists for this date and meal type',
        409,
      );
    }
    throw error;
  }
}

export async function listMeals(filters, role) {
  const query = {};
  if (role === 'resident') {
    query.status = 'PUBLISHED';
  } else if (filters.status) {
    query.status = filters.status;
  }

  if (filters.date) {
    query.date = dateValue(filters.date);
  } else if (filters.dateFrom || filters.dateTo) {
    query.date = {};
    if (filters.dateFrom) {
      query.date.$gte = dateValue(filters.dateFrom);
    }
    if (filters.dateTo) {
      const end = dateValue(filters.dateTo);
      end.setUTCDate(end.getUTCDate() + 1);
      query.date.$lt = end;
    }
  }
  if (filters.mealType) {
    query.mealType = filters.mealType;
  }

  const skip = (filters.page - 1) * filters.limit;
  const [meals, total] = await Promise.all([
    Meal.find(query)
      .sort({ date: 1, mealType: 1 })
      .skip(skip)
      .limit(filters.limit),
    Meal.countDocuments(query),
  ]);

  return {
    meals: meals.map(formatMeal),
    meta: {
      page: filters.page,
      limit: filters.limit,
      total,
      pages: Math.ceil(total / filters.limit),
    },
  };
}

export async function getMeal(mealId, role) {
  validId(mealId);
  const query = { _id: mealId };
  if (role === 'resident') {
    query.status = 'PUBLISHED';
  }
  const meal = await Meal.findOne(query);
  if (!meal) {
    throw new AppError('Meal not found', 404);
  }
  return formatMeal(meal);
}

export async function updateMeal(mealId, input, userId) {
  validId(mealId);
  const meal = await Meal.findById(mealId);
  if (!meal) {
    throw new AppError('Meal not found', 404);
  }

  const wasPublished = meal.status === 'PUBLISHED';

  const nextStartTime = input.startTime ?? meal.startTime;
  const nextEndTime = input.endTime ?? meal.endTime;
  if (nextEndTime <= nextStartTime) {
    throw new AppError('End time must be after start time', 400);
  }

  if (input.date !== undefined) {
    meal.date = dateValue(input.date);
  }
  for (const field of [
    'mealType',
    'menuItems',
    'startTime',
    'endTime',
    'status',
  ]) {
    if (input[field] !== undefined) {
      meal[field] = input[field];
    }
  }
  if (input.description !== undefined) {
    meal.description = input.description || undefined;
  }
  if (input.status === 'PUBLISHED' && !meal.publishedAt) {
    meal.publishedAt = new Date();
  } else if (input.status && input.status !== 'PUBLISHED') {
    meal.publishedAt = undefined;
  }
  meal.updatedBy = userId;

  try {
    await meal.save();
  } catch (error) {
    if (error?.code === 11000) {
      throw new AppError(
        'A meal schedule already exists for this date and meal type',
        409,
      );
    }
    throw error;
  }

  if (meal.status === 'PUBLISHED' || (wasPublished && meal.status !== 'DRAFT')) {
    await notifyActiveResidents({
      type: 'MENU_CHANGE',
      title: `Menu updated for ${meal.date.toISOString().slice(0, 10)} (${meal.mealType})`,
      message:
        meal.status === 'CANCELLED'
          ? `The ${meal.mealType} meal on ${meal.date.toISOString().slice(0, 10)} has been cancelled.`
          : `${meal.mealType} menu (${meal.startTime}–${meal.endTime}): ${meal.menuItems.join(', ')}.`,
      referenceId: meal.id,
      referenceModel: 'Meal',
      createdBy: userId,
    });
  }

  return formatMeal(meal);
}
