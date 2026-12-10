import { z } from 'zod';
import { ANNOUNCEMENT_CATEGORIES } from './announcement.model.js';
import { NOTIFICATION_TYPES } from './model.js';

export const createAnnouncementSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    message: z.string().trim().min(5).max(2000),
    category: z.enum(ANNOUNCEMENT_CATEGORIES).default('GENERAL'),
  })
  .strict();

export const notifyPaymentDuesSchema = z
  .object({
    residentId: z.string().length(24).optional(),
    periodMonth: z.string().regex(/^\d{4}-\d{2}$/).optional(),
    message: z.string().trim().min(5).max(1000).optional(),
  })
  .strict();

export const listNotificationsQuerySchema = z
  .object({
    unreadOnly: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    type: z.enum(NOTIFICATION_TYPES).optional(),
    recipientId: z.string().length(24).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const listAnnouncementsQuerySchema = z
  .object({
    category: z.enum(ANNOUNCEMENT_CATEGORIES).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();
