import { z } from 'zod';

const email = z.email().max(254).transform((value) => value.trim().toLowerCase());
const password = z
  .string()
  .min(12)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
    message: 'Password must be at most 72 bytes',
  });
const loginPassword = z
  .string()
  .min(1)
  .refine((value) => Buffer.byteLength(value, 'utf8') <= 72, {
    message: 'Password must be at most 72 bytes',
  });

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2).max(100),
    email,
    password,
    phone: z.string().trim().max(30).optional(),
  })
  .strict();

export const loginSchema = z
  .object({
    email,
    password: loginPassword,
  })
  .strict();

export const forgotPasswordSchema = z
  .object({
    email,
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    token: z.string().min(32).max(256),
    password,
  })
  .strict();

export const changePasswordSchema = z
  .object({
    currentPassword: loginPassword,
    newPassword: password,
  })
  .strict();

export const residentStatusSchema = z
  .object({
    status: z.enum(['ACTIVE', 'INACTIVE']),
  })
  .strict();
