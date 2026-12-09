import { z } from 'zod';
import { purposeEnum } from './build.validators.js';

export const recommendBody = z.object({
  budget: z.number({ error: 'Бюджет должен быть числом' }).positive('Бюджет должен быть больше 0').max(100_000_000, 'Слишком большой бюджет'),
  // Одно назначение (purpose) или несколько (purposes, до 3) — например игры + программирование
  purpose: purposeEnum.optional(),
  purposes: z.array(purposeEnum).min(1, 'Выберите хотя бы одно назначение').max(3, 'Можно выбрать не более 3 назначений').optional(),
  cpuManufacturer: z.enum(['AMD', 'Intel']).nullish(),
  gpuManufacturer: z.enum(['NVIDIA', 'AMD']).nullish(),
  ramCapacity: z.union([z.literal(16), z.literal(32), z.literal(64)]).nullish(),
  storageCapacity: z.union([z.literal(500), z.literal(1000), z.literal(2000)]).nullish(),
})
  .refine((b) => b.purpose || b.purposes?.length, { message: 'Укажите purpose или purposes', path: ['purposes'] })
  // Приводим к единому виду: массив уникальных назначений
  .transform((b) => ({ ...b, purposes: [...new Set(b.purposes?.length ? b.purposes : [b.purpose])] }));

export const checkBody = z.object({
  componentIds: z.array(z.number().int().positive()).min(1).max(12),
});
