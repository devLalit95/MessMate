import { z } from 'zod';

export const createLeaveSchema = z
  .object({
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    reason: z.string().trim().min(5).max(500),
  })
  .strict()
  .refine((value) => value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'End date cannot be before start date',
  });

export const rejectLeaveSchema = z
  .object({
    reason: z.string().trim().min(5).max(500),
  })
  .strict();

export const listLeaveQuerySchema = z
  .object({
    status: z.enum(['PENDING', 'APPROVED', 'REJECTED', 'CANCELLED']).optional(),
    residentId: z.string().length(24).optional(),
    startDate: z.iso.date().optional(),
    endDate: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
  .refine(
    (value) => !value.startDate || !value.endDate || value.endDate >= value.startDate,
    {
      path: ['endDate'],
      message: 'endDate cannot be before startDate',
    },
  );
