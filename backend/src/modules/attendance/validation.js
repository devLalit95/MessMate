import { z } from 'zod';

export const markAttendanceSchema = z
  .object({
    status: z.enum(['PRESENT']).default('PRESENT'),
  })
  .strict();

export const correctAttendanceSchema = z
  .object({
    status: z.enum(['PRESENT', 'ABSENT', 'CANCELLED']),
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export const listAttendanceQuerySchema = z
  .object({
    date: z.iso.date().optional(),
    dateFrom: z.iso.date().optional(),
    dateTo: z.iso.date().optional(),
    mealType: z.enum(['breakfast', 'lunch', 'dinner']).optional(),
    status: z.enum(['PRESENT', 'ABSENT', 'CANCELLED']).optional(),
    residentId: z.string().length(24).optional(),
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
