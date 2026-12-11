import { z } from 'zod';

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/);
const date = z.iso.date();

export const dashboardQuerySchema = z.object({
  periodMonth: month.optional(),
  date: date.optional(),
}).strict();

export const reportQuerySchema = z.object({
  dateFrom: date.optional(),
  dateTo: date.optional(),
  format: z.enum(['json', 'xlsx', 'pdf']).default('json'),
}).strict().refine((value) => !value.dateFrom || !value.dateTo || value.dateFrom <= value.dateTo, {
  path: ['dateTo'],
  message: 'dateTo cannot be before dateFrom',
});

export const reportTypeSchema = z.enum([
  'residents', 'attendance', 'leaves', 'guest-meals', 'complaints', 'payments', 'expenses',
]);
