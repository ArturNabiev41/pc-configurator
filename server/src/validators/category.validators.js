import { z } from 'zod';

const slug = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'slug: латиница, цифры и дефисы');

export const createCategoryBody = z.object({
  name: z.string().trim().min(2).max(60),
  slug,
  description: z.string().trim().max(500).nullish(),
});

export const updateCategoryBody = createCategoryBody
  .partial()
  .refine((b) => Object.keys(b).length > 0, { message: 'Передайте хотя бы одно поле для изменения' });
