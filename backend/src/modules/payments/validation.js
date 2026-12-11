import Decimal from 'decimal.js';
import { z } from 'zod';

const money = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, 'Enter an amount with up to 2 decimal places')
  .refine((value) => new Decimal(value).gte(0), 'Amount cannot be negative');

const positiveMoney = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, 'Enter an amount with up to 2 decimal places')
  .refine((value) => new Decimal(value).gt(0), 'Amount must be greater than zero');

const periodFields = {
  periodMonth: z.string().regex(/^\d{4}-\d{2}$/),
  messMode: z.enum(['FIXED', 'ATTENDANCE']).optional(),
  fixedMessCharge: money.optional(),
  messRatePerMeal: money.optional(),
  dueDate: z.iso.date(),
  discount: money.optional(),
  additionalCharges: z
    .array(
      z.object({
        name: z.string().trim().min(1).max(100),
        amount: money,
      }).strict(),
    )
    .max(20)
    .optional(),
};

export const generateBillsSchema = z.object(periodFields).strict();
export const previewBillsSchema = z.object(periodFields).strict();

export const recordPaymentSchema = z
  .object({
    residentId: z.string().length(24),
    amount: positiveMoney,
    paymentDate: z.iso.date(),
    method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']),
    externalReference: z.string().trim().max(200).optional(),
    notes: z.string().trim().max(500).optional(),
    allocations: z
      .array(
        z.object({
          billId: z.string().length(24),
          amount: positiveMoney,
        }).strict(),
      )
      .min(1)
      .optional(),
  })
  .strict();

export const listBillsQuerySchema = z
  .object({
    residentId: z.string().length(24).optional(),
    periodMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    status: z.enum(['DRAFT', 'UNPAID', 'PARTIALLY_PAID', 'PAID', 'OVERDUE']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const listPaymentsQuerySchema = z
  .object({
    residentId: z.string().length(24).optional(),
    method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const listOwnPaymentsQuerySchema = z.object({
  method: z.enum(['CASH', 'UPI', 'BANK_TRANSFER']).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(50),
}).strict();
