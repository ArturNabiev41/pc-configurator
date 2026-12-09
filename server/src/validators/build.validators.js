import { z } from 'zod';
import { paginationQuery } from './common.js';

export const purposeEnum = z.enum(['gaming', 'office', 'programming', 'video_editing', 'design', 'universal']);

const componentIds = z.array(z.number().int().positive()).min(1, 'Укажите комплектующие').max(12);

export const createBuildBody = z.object({
  name: z.string().trim().min(2).max(100),
  budget: z.number().positive().max(100_000_000),
  purpose: purposeEnum,
  description: z.string().trim().max(2000).nullish(),
  componentIds, // userId НЕ принимается: владелец берётся из JWT (req.user.id)
});

export const updateBuildBody = createBuildBody
  .partial()
  .refine((b) => Object.keys(b).length > 0, { message: 'Передайте хотя бы одно поле для изменения' });

export const listBuildsQuery = z.object({
  ...paginationQuery,
  scope: z.enum(['own', 'all']).default('own'),
  purpose: purposeEnum.optional(),
});

export const compareBody = z.object({
  buildIds: z
    .array(z.number().int().positive())
    .min(2, 'Для сравнения нужно минимум 2 сборки')
    .max(3, 'Для сравнения можно выбрать не более 3 сборок')
    .refine((ids) => new Set(ids).size === ids.length, { message: 'ID сборок не должны повторяться' }),
});
