import { api, bearer, createUser, prisma, resetDb, tokenFor, recommendedComponentIds } from './helpers.js';

let adminToken;
let userToken;
let cpuCategory;

beforeAll(async () => {
  await resetDb();
  await createUser({ email: 'admin@test.kz', role: 'admin' });
  await createUser({ email: 'user@test.kz' });
  adminToken = await tokenFor('admin@test.kz');
  userToken = await tokenFor('user@test.kz');
  cpuCategory = await prisma.category.findUnique({ where: { slug: 'cpu' } });
});
afterAll(() => prisma.$disconnect());

const cpuSpecs = {
  socket: 'AM5', cores: 6, threads: 12, baseFrequency: 3.5, boostFrequency: 5.0, tdp: 65,
  memoryTypes: ['DDR5'], supportedChipsets: ['B650'], integratedGraphics: true, perfScore: 50,
};

describe('GET /api/components (список, фильтры, связанные данные)', () => {
  test('возвращает пагинацию и категорию каждого товара (include)', async () => {
    const res = await api().get('/api/components?limit=5&page=2');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5);
    expect(res.body.meta).toMatchObject({ page: 2, limit: 5 });
    expect(res.body.meta.total).toBeGreaterThanOrEqual(80);
    expect(res.body.data[0].category).toEqual({ id: expect.any(Number), name: expect.any(String), slug: expect.any(String) });
    expect(typeof res.body.data[0].price).toBe('number');
  });

  test('фильтры: категория, производитель, цена, поиск', async () => {
    const byCat = await api().get('/api/components?category=gpu&limit=100');
    expect(byCat.body.data.every((c) => c.category.slug === 'gpu')).toBe(true);
    const byMfr = await api().get('/api/components?category=cpu&manufacturer=amd&limit=100');
    expect(byMfr.body.data.length).toBeGreaterThan(0);
    expect(byMfr.body.data.every((c) => c.manufacturer === 'AMD')).toBe(true);
    const byPrice = await api().get('/api/components?minPrice=50000&maxPrice=60000&limit=100');
    expect(byPrice.body.data.every((c) => c.price >= 50000 && c.price <= 60000)).toBe(true);
    const search = await api().get('/api/components?q=ryzen 7');
    expect(search.body.data.length).toBeGreaterThan(0);
    expect(search.body.data.every((c) => /ryzen 7/i.test(c.name))).toBe(true);
  });

  test('сортировка по цене и названию', async () => {
    const asc = (await api().get('/api/components?sort=price_asc&limit=50')).body.data.map((c) => c.price);
    expect(asc).toEqual([...asc].sort((a, b) => a - b));
    const desc = (await api().get('/api/components?sort=price_desc&limit=50')).body.data.map((c) => c.price);
    expect(desc).toEqual([...desc].sort((a, b) => b - a));
    const names = (await api().get('/api/components?category=cpu&sort=name_desc&limit=50')).body.data.map((c) => c.name);
    expect(names).toEqual([...names].sort().reverse());
  });

  test('некорректные параметры → 400', async () => {
    expect((await api().get('/api/components?sort=bogus')).status).toBe(400);
    expect((await api().get('/api/components?limit=1000')).status).toBe(400);
    expect((await api().get('/api/components/abc')).status).toBe(400);
  });

  test('GET /components/:id возвращает связанную категорию; несуществующий → 404', async () => {
    const res = await api().get('/api/components/1');
    expect(res.status).toBe(200);
    expect(res.body.data.category.slug).toBeDefined();
    expect(res.body.data.specifications).toBeDefined();
    expect((await api().get('/api/components/999999')).status).toBe(404);
  });

  test('популярные и список производителей', async () => {
    const pop = await api().get('/api/components/popular?limit=3');
    expect(pop.status).toBe(200);
    expect(pop.body.data).toHaveLength(3);
    const mfr = await api().get('/api/components/manufacturers?category=cpu');
    expect(mfr.body.data).toEqual(expect.arrayContaining(['AMD', 'Intel']));
  });
});

describe('CRUD комплектующего (admin)', () => {
  let id;
  const payload = () => ({
    name: 'AMD Ryzen 5 TEST', manufacturer: 'AMD', categoryId: cpuCategory.id, price: 55000,
    specifications: cpuSpecs, description: 'Тестовый процессор', imageUrl: '/assets/img/cpu.svg',
  });

  test('POST: создание → 201 и появляется в каталоге', async () => {
    const res = await api().post('/api/components').set(bearer(adminToken)).send(payload());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({ name: 'AMD Ryzen 5 TEST', price: 55000 });
    id = res.body.data.id;
    const list = await api().get('/api/components?q=Ryzen 5 TEST');
    expect(list.body.data.map((c) => c.id)).toContain(id);
  });

  test('POST: дубликат (категория + название) → 409', async () => {
    const res = await api().post('/api/components').set(bearer(adminToken)).send(payload());
    expect(res.status).toBe(409);
  });

  test('POST: характеристики не соответствуют категории → 400 с деталями', async () => {
    const bad = { ...payload(), name: 'Bad CPU', specifications: { socket: 'AM5', cores: 'шесть' } };
    const res = await api().post('/api/components').set(bearer(adminToken)).send(bad);
    expect(res.status).toBe(400);
    expect(res.body.error.details.length).toBeGreaterThan(0);
    expect(res.body.error.details[0].field).toMatch(/^specifications/);
  });

  test('POST: цена ≤ 0, неизвестная категория, лишнее поле в specifications → 400', async () => {
    expect((await api().post('/api/components').set(bearer(adminToken)).send({ ...payload(), name: 'N1', price: -5 })).status).toBe(400);
    expect((await api().post('/api/components').set(bearer(adminToken)).send({ ...payload(), name: 'N2', categoryId: 9999 })).status).toBe(400);
    expect((await api().post('/api/components').set(bearer(adminToken)).send({ ...payload(), name: 'N3', specifications: { ...cpuSpecs, color: 'red' } })).status).toBe(400);
  });

  test('PATCH: изменение цены → 200', async () => {
    const res = await api().patch(`/api/components/${id}`).set(bearer(adminToken)).send({ price: 49990 });
    expect(res.status).toBe(200);
    expect(res.body.data.price).toBe(49990);
    expect((await api().get(`/api/components/${id}`)).body.data.price).toBe(49990);
  });

  test('PATCH: пустое тело и несуществующий id', async () => {
    expect((await api().patch(`/api/components/${id}`).set(bearer(adminToken)).send({})).status).toBe(400);
    expect((await api().patch('/api/components/999999').set(bearer(adminToken)).send({ price: 1 })).status).toBe(404);
  });

  test('DELETE: удаление → 200, затем 404', async () => {
    expect((await api().delete(`/api/components/${id}`).set(bearer(adminToken))).status).toBe(200);
    expect((await api().get(`/api/components/${id}`)).status).toBe(404);
    expect((await api().delete(`/api/components/${id}`).set(bearer(adminToken))).status).toBe(404);
  });

  test('DELETE: комплектующее, входящее в сборку, удалить нельзя → 409', async () => {
    const { ids } = await recommendedComponentIds();
    const created = await api().post('/api/builds').set(bearer(userToken)).send({ name: 'Сборка для теста', budget: 400000, purpose: 'gaming', componentIds: ids });
    expect(created.status).toBe(201);
    const res = await api().delete(`/api/components/${ids[0]}`).set(bearer(adminToken));
    expect(res.status).toBe(409);
  });
});
