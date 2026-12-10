import { z } from 'zod';

const mealType = z.enum(['breakfast', 'lunch', 'dinner']);

export const createPollSchema = z
  .object({
    title: z.string().trim().min(3).max(150),
    description: z.string().trim().max(500).optional(),
    mealType: mealType.optional(),
    options: z.array(z.string().trim().min(1).max(120)).min(2).max(15),
    startDate: z.iso.date(),
    endDate: z.iso.date(),
    allowVoteChange: z.boolean().default(false),
  })
  .strict()
  .refine((value) => value.endDate >= value.startDate, {
    path: ['endDate'],
    message: 'End date cannot be before start date',
  })
  .refine(
    (value) => {
      const normalized = value.options.map((item) => item.toLowerCase());
      return new Set(normalized).size === normalized.length;
    },
    {
      path: ['options'],
      message: 'Poll options must be unique',
    },
  );

export const updatePollSchema = z
  .object({
    status: z.enum(['ACTIVE', 'CLOSED']).optional(),
    allowVoteChange: z.boolean().optional(),
    endDate: z.iso.date().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Provide at least one poll field to update',
  });

export const castVoteSchema = z
  .object({
    optionId: z.string().trim().min(1).max(100),
  })
  .strict();

export const listPollsQuerySchema = z
  .object({
    status: z.enum(['ACTIVE', 'CLOSED']).optional(),
    activeOnly: z
      .enum(['true', 'false'])
      .transform((value) => value === 'true')
      .optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(50),
  })
  .strict();

export const createFeedbackSchema = z
  .object({
    date: z.iso.date(),
    mealType,
    dishName: z.string().trim().min(1).max(100).optional(),
    rating: z.coerce.number().int().min(1).max(5),
    comment: z.string().trim().max(1000).optional(),
  })
  .strict();

export const listFeedbackQuerySchema = z
  .object({
    mealType: mealType.optional(),
    rating: z.coerce.number().int().min(1).max(5).optional(),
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
