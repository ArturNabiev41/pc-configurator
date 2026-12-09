import { z } from 'zod';

// Характеристики (JSON) зависят от категории комплектующего.
// Для каждой стандартной категории (slug) задана строгая схема Zod.

const memoryType = z.enum(['DDR4', 'DDR5']);
const mbFormFactor = z.enum(['E-ATX', 'ATX', 'Micro-ATX', 'Mini-ITX']);
const storageInterface = z.enum(['NVMe M.2', 'SATA III']);
const pos = (max = 100000) => z.number().positive().max(max);
const posInt = (max = 100000) => z.number().int().positive().max(max);
const score = z.number().int().min(1).max(100);

export const specSchemas = {
  cpu: z
    .object({
      socket: z.string().min(2),
      cores: posInt(256),
      threads: posInt(512),
      baseFrequency: pos(10), // ГГц
      boostFrequency: pos(10), // ГГц
      tdp: posInt(1000), // Вт (максимальное длительное энергопотребление)
      memoryTypes: z.array(memoryType).min(1),
      supportedChipsets: z.array(z.string().min(2)).min(1),
      integratedGraphics: z.boolean(),
      perfScore: score, // условный индекс производительности каталога (1–100)
    })
    .strict()
    .refine((s) => s.threads >= s.cores, { message: 'threads не может быть меньше cores', path: ['threads'] })
    .refine((s) => s.boostFrequency >= s.baseFrequency, { message: 'boostFrequency не может быть меньше baseFrequency', path: ['boostFrequency'] }),

  gpu: z
    .object({
      memory: posInt(256), // ГБ
      memoryType: z.string().min(3), // GDDR6, GDDR6X ...
      length: posInt(600), // мм
      tdp: posInt(1000),
      recommendedPsu: posInt(2000), // Вт (рекомендация производителя)
      perfScore: score,
    })
    .strict(),

  motherboard: z
    .object({
      socket: z.string().min(2),
      chipset: z.string().min(2),
      memoryType,
      formFactor: mbFormFactor,
      maxMemory: posInt(4096), // ГБ
      ramSlots: posInt(16),
      m2Slots: z.number().int().min(0).max(10),
      sataPorts: z.number().int().min(0).max(16),
    })
    .strict(),

  ram: z
    .object({
      memoryType,
      capacity: posInt(2048), // суммарный объём комплекта, ГБ
      frequency: posInt(20000), // МГц
      modules: posInt(16), // число планок в комплекте
    })
    .strict()
    .refine((s) => s.capacity % s.modules === 0, { message: 'capacity должен делиться на modules', path: ['capacity'] }),

  storage: z
    .object({
      storageType: z.enum(['SSD', 'HDD']),
      capacity: posInt(100000), // ГБ
      interface: storageInterface,
      readSpeed: posInt(20000), // МБ/с
    })
    .strict(),

  psu: z
    .object({
      wattage: posInt(3000),
      formFactor: z.enum(['ATX', 'SFX']),
      certification: z.string().min(2), // 80+ Bronze и т.д.
      modular: z.boolean(),
    })
    .strict(),

  case: z
    .object({
      formFactor: z.string().min(3), // Mid Tower, Mini-ITX ...
      supportedMotherboardFormats: z.array(mbFormFactor).min(1),
      maxGpuLength: posInt(700), // мм
      maxCoolerHeight: posInt(300), // мм (для воздушных кулеров)
      maxRadiatorSize: z.number().int().min(0).max(560), // мм, 0 — СЖО не поддерживается
      supportedPsuFormFactors: z.array(z.enum(['ATX', 'SFX'])).min(1),
    })
    .strict(),

  cooler: z
    .object({
      type: z.enum(['Air', 'AIO']),
      supportedSockets: z.array(z.string().min(2)).min(1),
      tdp: posInt(1000),
      height: z.number().int().min(0).max(300), // мм, для воздушных; для СЖО 0
      radiatorSize: z.number().int().min(0).max(560), // мм, для СЖО; для воздушных 0
    })
    .strict(),
};

export const REQUIRED_CATEGORY_SLUGS = ['cpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'cooler'];

/**
 * Проверяет характеристики по slug категории. Для пользовательских категорий
 * (созданных администратором) требуется просто JSON-объект.
 * Возвращает список ошибок вида [{field, message}] либо пустой массив.
 */
export function validateSpecifications(categorySlug, specifications) {
  const schema = specSchemas[categorySlug];
  if (!schema) {
    const ok = specifications && typeof specifications === 'object' && !Array.isArray(specifications);
    return ok ? [] : [{ field: 'specifications', message: 'Характеристики должны быть JSON-объектом' }];
  }
  const result = schema.safeParse(specifications);
  if (result.success) return [];
  return result.error.issues.map((i) => ({
    field: ['specifications', ...i.path].join('.'),
    message: i.message,
  }));
}
