import Decimal from 'decimal.js';
import { z } from 'zod';

const email = z.email().max(254).transform((value) => value.trim().toLowerCase());
const rent = z
  .string()
  .regex(/^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/, 'Enter an amount with up to 2 decimal places')
  .refine((value) => new Decimal(value).isPositive(), 'Rent must be greater than zero');
const date = z.iso.date();
const emergencyContact = z
  .object({
    name: z.string().trim().min(2).max(100),
    phone: z.string().trim().min(5).max(30),
    relationship: z.string().trim().min(2).max(50),
  })
  .strict();

export const createResidentSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email,
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(500).optional(),
    emergencyContact: emergencyContact.optional(),
    roomNumber: z.string().trim().min(1).max(30).optional(),
    joiningDate: date,
    monthlyRent: rent,
    temporaryPassword: z
      .string()
      .min(12)
      .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
        message: 'Temporary password must be at most 72 bytes',
      }),
    leavingDate: date.optional(),
  })
  .strict()
  .refine(
    (value) => !value.leavingDate || value.leavingDate >= value.joiningDate,
    {
      path: ['leavingDate'],
      message: 'Leaving date cannot be before joining date',
    },
  );

export const updateResidentSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100).optional(),
    email: email.optional(),
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(500).optional(),
    emergencyContact: emergencyContact.nullable().optional(),
    roomNumber: z.string().trim().min(1).max(30).nullable().optional(),
    joiningDate: date.optional(),
    leavingDate: date.nullable().optional(),
    monthlyRent: rent.optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one resident field to update',
  });

export const updateOwnProfileSchema = z
  .object({
    phone: z.string().trim().max(30).optional(),
    address: z.string().trim().max(500).optional(),
    emergencyContact: emergencyContact.nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one profile field to update',
  });

export const residentStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE']),
  })
  .strict();

export const listResidentsQuerySchema = z
  .object({
    search: z.string().trim().max(100).optional(),
    status: z.enum(['PENDING_APPROVAL', 'ACTIVE', 'INACTIVE']).optional(),
    roomNumber: z.string().trim().max(30).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    sortBy: z.enum(['createdAt', 'fullName', 'joiningDate', 'roomNumber']).default('createdAt'),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  })
  .strict();
