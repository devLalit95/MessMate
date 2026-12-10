import Decimal from 'decimal.js';
import { z } from 'zod';

const money = z
  .string()
  .regex(
    /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/,
    'Enter an amount with up to 2 decimal places',
  )
  .refine((value) => new Decimal(value).gte(0), 'Amount cannot be negative');

const mealType = z.enum(['breakfast', 'lunch', 'dinner']);
const guestMealStatus = z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']);

export const updateGuestMealConfigSchema = z
  .object({
    breakfastRate: money,
    lunchRate: money,
    dinnerRate: money,
  })
  .strict();

export const createGuestMealSchema = z
  .object({
    date: z.iso.date(),
    mealType,
    guestCount: z.coerce.number().int().min(1).max(20),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const rejectGuestMealSchema = z
  .object({
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export const listGuestMealsQuerySchema = z
  .object({
    status: guestMealStatus.optional(),
    mealType: mealType.optional(),
    residentId: z.string().length(24).optional(),
    date: z.iso.date().optional(),
    dateFrom: z.iso.date().optional(),
    dateTo: z.iso.date().optional(),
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

export const dailyCountsQuerySchema = z
  .object({
    date: z.iso.date().optional(),
    dateFrom: z.iso.date().optional(),
    dateTo: z.iso.date().optional(),
  })
  .strict()
  .refine(
    (value) => !value.dateFrom || !value.dateTo || value.dateTo >= value.dateFrom,
    {
      path: ['dateTo'],
      message: 'dateTo cannot be before dateFrom',
    },
  );

export const guestMealReportQuerySchema = z
  .object({
    periodMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    dateFrom: z.iso.date().optional(),
    dateTo: z.iso.date().optional(),
    residentId: z.string().length(24).optional(),
    status: guestMealStatus.optional(),
  })
  .strict()
  .refine(
    (value) => !value.dateFrom || !value.dateTo || value.dateTo >= value.dateFrom,
    {
      path: ['dateTo'],
      message: 'dateTo cannot be before dateFrom',
    },
  );
