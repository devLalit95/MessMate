import { z } from 'zod';
import {
  COMPLAINT_CATEGORIES,
  COMPLAINT_PRIORITIES,
  COMPLAINT_STATUSES,
} from './model.js';

export const createComplaintSchema = z
  .object({
    category: z.enum(COMPLAINT_CATEGORIES),
    description: z.string().trim().min(5).max(2000),
  })
  .strict();

export const updateComplaintSchema = z
  .object({
    status: z.enum(COMPLAINT_STATUSES).optional(),
    priority: z.enum(COMPLAINT_PRIORITIES).optional(),
    assignedStaff: z.string().trim().max(120).nullable().optional(),
    resolutionNotes: z.string().trim().max(1000).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one complaint field to update',
  });

export const complaintFeedbackSchema = z
  .object({
    comment: z.string().trim().min(5).max(1000),
  })
  .strict();

export const listComplaintsQuerySchema = z
  .object({
    status: z.enum(COMPLAINT_STATUSES).optional(),
    category: z.enum(COMPLAINT_CATEGORIES).optional(),
    priority: z.enum(COMPLAINT_PRIORITIES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();
