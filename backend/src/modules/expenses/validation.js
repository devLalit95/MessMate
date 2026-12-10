import Decimal from 'decimal.js';
import { z } from 'zod';

const positiveMoney = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, 'Enter an amount with up to 2 decimal places')
  .refine((value) => new Decimal(value).gt(0), 'Amount must be greater than zero');

const expenseFields = {
  title: z.string().trim().min(2).max(120),
  categoryId: z.string().length(24),
  description: z.string().trim().max(1000).optional(),
  totalAmount: positiveMoney,
  expenseDate: z.iso.date(),
  vendor: z.string().trim().max(150).optional(),
};

export const createExpenseSchema = z.object(expenseFields).strict();

export const updateExpenseSchema = z
  .object({
    title: z.string().trim().min(2).max(120).optional(),
    categoryId: z.string().length(24).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
    totalAmount: positiveMoney.optional(),
    expenseDate: z.iso.date().optional(),
    vendor: z.string().trim().max(150).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one expense field to update',
  });

export const createCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(60),
  })
  .strict();

export const recordExpensePaymentSchema = z
  .object({
    amount: positiveMoney,
    paymentDate: z.iso.date(),
    method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER', 'CHEQUE']),
    reference: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(500).optional(),
  })
  .strict();

export const listExpensesQuerySchema = z
  .object({
    categoryId: z.string().length(24).optional(),
    periodMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    dateFrom: z.iso.date().optional(),
    dateTo: z.iso.date().optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict()
  .refine((value) => !value.dateFrom || !value.dateTo || value.dateTo >= value.dateFrom, {
    path: ['dateTo'],
    message: 'dateTo cannot be before dateFrom',
  });

export const monthlyExpenseReportQuerySchema = z
  .object({
    periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
  })
  .strict();
