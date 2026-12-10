import { z } from 'zod';

const date = z.iso.date();
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Enter a valid 24-hour time');

const mealFields = {
  date,
  mealType: z.enum(['breakfast', 'lunch', 'dinner']),
  menuItems: z
    .array(z.string().trim().min(1).max(100))
    .min(1)
    .max(30),
  startTime: time,
  endTime: time,
  description: z.string().trim().max(500).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).optional(),
};

export const createMealSchema = z
  .object(mealFields)
  .strict()
  .refine((value) => value.endTime > value.startTime, {
    path: ['endTime'],
    message: 'End time must be after start time',
  });

export const updateMealSchema = z
  .object({
    date: date.optional(),
    mealType: z.enum(['breakfast', 'lunch', 'dinner']).optional(),
    menuItems: z
      .array(z.string().trim().min(1).max(100))
      .min(1)
      .max(30)
      .optional(),
    startTime: time.optional(),
    endTime: time.optional(),
    description: z.string().trim().max(500).nullable().optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one meal field to update',
  })
  .refine(
    (value) =>
      !value.startTime ||
      !value.endTime ||
      value.endTime > value.startTime,
    {
      path: ['endTime'],
      message: 'End time must be after start time',
    },
  );

export const listMealsQuerySchema = z
  .object({
    date: date.optional(),
    dateFrom: date.optional(),
    dateTo: date.optional(),
    mealType: z.enum(['breakfast', 'lunch', 'dinner']).optional(),
    status: z.enum(['DRAFT', 'PUBLISHED', 'CANCELLED']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
  .refine(
    (value) => !value.dateFrom || !value.dateTo || value.dateTo >= value.dateFrom,
    {
      path: ['dateTo'],
      message: 'dateTo cannot be before dateFrom',
    },
  );
