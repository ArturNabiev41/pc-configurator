import { z } from 'zod';
import { paginationQuery } from './common.js';

const price = z.coerce.number().positive('Цена должна быть больше 0').max(100_000_000);

export const listComponentsQuery = z.object({
  ...paginationQuery,
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(60).optional(), // slug категории
  categoryId: z.coerce.number().int().positive().optional(),
  manufacturer: z.string().trim().max(60).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  sort: z.enum(['price_asc', 'price_desc', 'name_asc', 'name_desc', 'newest']).default('name_asc'),
});

export const createComponentBody = z.object({
  name: z.string().trim().min(2).max(160),
  manufacturer: z.string().trim().min(2).max(60),
  categoryId: z.number().int().positive(),
  price,
  specifications: z.record(z.string(), z.any()),
  description: z.string().trim().max(2000).nullish(),
  imageUrl: z.string().trim().max(500).nullish(),
});

export const updateComponentBody = createComponentBody
  .partial()
  .refine((b) => Object.keys(b).length > 0, { message: 'Передайте хотя бы одно поле для изменения' });

export const popularQuery = z.object({ limit: z.coerce.number().int().min(1).max(20).default(6) });
