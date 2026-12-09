import { api, prisma, resetDb } from './helpers.js';
import { checkCompatibility } from '../src/services/compatibility.service.js';

beforeAll(() => resetDb());
afterAll(() => prisma.$disconnect());

const recommend = (body) => api().post('/api/configurator/recommend').send(body);

// Преобразуем ответ API в структуру частей сборки и перепроверяем совместимость независимо от алгоритма
const partsOf = (build) => Object.fromEntries(build.items.map((i) => [i.category.slug, { ...i.component, category: { slug: i.category.slug } }]));

describe('POST /api/configurator/recommend', () => {
  test('гость получает три варианта сборки в пределах бюджета', async () => {
    const res = await recommend({ budget: 500000, purpose: 'gaming' });
    expect(res.status).toBe(200);
    expect(res.body.builds.map((b) => b.tier).sort()).toEqual(['balanced', 'economy', 'max']);
    for (const b of res.body.builds) {
      expect(b.totalPrice).toBeLessThanOrEqual(500000);
      expect(b.remainingBudget).toBeCloseTo(500000 - b.totalPrice, 2);
      expect(b.budgetUsagePercent).toBeLessThanOrEqual(100);
      expect(b.performance.score).toBeGreaterThan(0);
      expect(b.reasoning.length).toBeGreaterThan(3);
      expect(b.items.length).toBe(8);
      expect(b.items.reduce((s, i) => s + i.price, 0)).toBeCloseTo(b.totalPrice, 2);
    }
  });

  test('каждая возвращённая сборка проходит независимую проверку совместимости', async () => {
    for (const [budget, purpose] of [[400000, 'gaming'], [600000, 'video_editing'], [1000000, 'universal'], [300000, 'office'], [500000, 'programming']]) {
      const res = await recommend({ budget, purpose });
      expect(res.status).toBe(200);
      for (const b of res.body.builds) {
        expect(b.compatibility.compatible).toBe(true);
        expect(checkCompatibility(partsOf(b)).compatible).toBe(true);
      }
    }
  });

  test('экономичная дешевле остальных, максимальная имеет наибольшую оценку', async () => {
    const res = await recommend({ budget: 800000, purpose: 'gaming' });
    const by = Object.fromEntries(res.body.builds.map((b) => [b.tier, b]));
    expect(by.economy.totalPrice).toBeLessThanOrEqual(by.balanced.totalPrice);
    expect(by.economy.totalPrice).toBeLessThanOrEqual(by.max.totalPrice);
    expect(by.max.performance.score).toBeGreaterThanOrEqual(by.balanced.performance.score);
    expect(by.max.performance.score).toBeGreaterThanOrEqual(by.economy.performance.score);
  });

  test('больший бюджет не ухудшает лучшую оценку', async () => {
    const small = await recommend({ budget: 400000, purpose: 'gaming' });
    const big = await recommend({ budget: 900000, purpose: 'gaming' });
    const top = (r) => Math.max(...r.body.builds.map((b) => b.performance.score));
    expect(top(big)).toBeGreaterThan(top(small));
  });

  test('недостаточный бюджет → 400 INSUFFICIENT_BUDGET с минимальной суммой', async () => {
    const res = await recommend({ budget: 100000, purpose: 'gaming' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INSUFFICIENT_BUDGET');
    expect(res.body.error.details.minimumBudget).toBeGreaterThan(100000);
    expect(res.body.error.message).toMatch(/недостаточно/i);
  });

  test('предпочтения учитываются: производитель CPU/GPU, объём ОЗУ и SSD', async () => {
    const res = await recommend({ budget: 800000, purpose: 'gaming', cpuManufacturer: 'Intel', gpuManufacturer: 'NVIDIA', ramCapacity: 16, storageCapacity: 1000 });
    expect(res.status).toBe(200);
    for (const b of res.body.builds) {
      const p = partsOf(b);
      expect(p.cpu.manufacturer).toBe('Intel');
      expect(p.gpu.manufacturer).toBe('NVIDIA');
      expect(p.ram.specifications.capacity).toBe(16);
      expect(p.storage.specifications.capacity).toBe(1000);
    }
  });

  test('невыполнимые предпочтения → понятная ошибка, а не фиктивная сборка', async () => {
    const res = await recommend({ budget: 150000, purpose: 'gaming', ramCapacity: 64 });
    expect(res.status).toBe(400);
    expect(['INSUFFICIENT_BUDGET', 'NO_COMPATIBLE_BUILD']).toContain(res.body.error.code);
  });

  test('для офиса возможна сборка без дискретной видеокарты (встроенная графика)', async () => {
    const res = await recommend({ budget: 300000, purpose: 'office' });
    expect(res.status).toBe(200);
    const eco = res.body.builds.find((b) => b.tier === 'economy');
    expect(eco.items.some((i) => i.category.slug === 'gpu')).toBe(false);
    expect(eco.compatibility.compatible).toBe(true);
  });

  test('для игр дискретная видеокарта обязательна', async () => {
    const res = await recommend({ budget: 400000, purpose: 'gaming' });
    for (const b of res.body.builds) expect(b.items.some((i) => i.category.slug === 'gpu')).toBe(true);
  });

  test.each([
    ['отрицательный бюджет', { budget: -1, purpose: 'gaming' }],
    ['бюджет-строка', { budget: '500000', purpose: 'gaming' }],
    ['неизвестное назначение', { budget: 500000, purpose: 'mining' }],
    ['недопустимый объём ОЗУ', { budget: 500000, purpose: 'gaming', ramCapacity: 24 }],
    ['недопустимый производитель', { budget: 500000, purpose: 'gaming', cpuManufacturer: 'VIA' }],
    ['пустое тело', {}],
  ])('валидация: %s → 400', async (_n, body) => {
    const res = await recommend(body);
    expect(res.status).toBe(400);
  });
});

describe('POST /api/configurator/check', () => {
  test('сообщает о несовместимости набора', async () => {
    const cpu = await prisma.component.findFirst({ where: { name: 'Intel Core i5-12400F (OEM)' } });
    const mb = await prisma.component.findFirst({ where: { name: 'Gigabyte B650 AORUS PRO AX' } });
    const res = await api().post('/api/configurator/check').send({ componentIds: [cpu.id, mb.id] });
    expect(res.status).toBe(200);
    expect(res.body.data.compatibility.compatible).toBe(false);
    expect(res.body.data.compatibility.complete).toBe(false);
  });

  test('несуществующие ID → 400', async () => {
    const res = await api().post('/api/configurator/check').send({ componentIds: [999999] });
    expect(res.status).toBe(400);
  });
});

describe('Служебное', () => {
  test('неизвестный маршрут API → JSON 404', async () => {
    const res = await api().get('/api/unknown');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
  test('публичная статистика', async () => {
    const res = await api().get('/api/stats');
    expect(res.status).toBe(200);
    expect(res.body.data.categories).toBe(8);
  });
});

describe('Несколько назначений', () => {
  test('purposes: игры + программирование → требования объединяются', async () => {
    const res = await recommend({ budget: 600000, purposes: ['gaming', 'programming'] });
    expect(res.status).toBe(200);
    expect(res.body.meta.purposes).toEqual(['gaming', 'programming']);
    expect(res.body.meta.purposeLabel).toBe('Игры + Программирование');
    for (const b of res.body.builds) {
      const p = partsOf(b);
      expect(p.gpu).toBeDefined(); // игры требуют дискретную видеокарту
      expect(p.cpu.specifications.cores).toBeGreaterThanOrEqual(6); // программирование: ≥6 ядер
      expect(p.ram.specifications.capacity).toBeGreaterThanOrEqual(16);
      expect(b.compatibility.compatible).toBe(true);
    }
  });
  test('больше трёх назначений, пустой массив и отсутствие назначения → 400', async () => {
    expect((await recommend({ budget: 500000, purposes: ['gaming', 'office', 'design', 'universal'] })).status).toBe(400);
    expect((await recommend({ budget: 500000, purposes: [] })).status).toBe(400);
    expect((await recommend({ budget: 500000 })).status).toBe(400);
  });
});
