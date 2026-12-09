import { z } from 'zod';

export const idParam = z.object({ id: z.coerce.number().int().positive('id должен быть положительным целым числом') });

export const paginationQuery = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(12),
};
