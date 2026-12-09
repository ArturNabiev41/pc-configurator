import { api, bearer, createUser, prisma, resetDb, tokenFor, recommendedComponentIds } from './helpers.js';

let tokenA;
let tokenB;
let adminToken;
let userB;
let ids;

beforeAll(async () => {
  await resetDb();
  await createUser({ email: 'a@test.kz' });
  userB = await createUser({ email: 'b@test.kz' });
  await createUser({ email: 'admin@test.kz', role: 'admin' });
  tokenA = await tokenFor('a@test.kz');
  tokenB = await tokenFor('b@test.kz');
  adminToken = await tokenFor('admin@test.kz');
  ({ ids } = await recommendedComponentIds(450000, 'gaming'));
});
afterAll(() => prisma.$disconnect());

const body = (extra = {}) => ({ name: 'Моя сборка', budget: 450000, purpose: 'gaming', description: 'Тест', componentIds: ids, ...extra });

describe('CRUD сборок', () => {
  let buildId;

  test('без JWT → 401', async () => {
    expect((await api().get('/api/builds')).status).toBe(401);
    expect((await api().post('/api/builds').send(body())).status).toBe(401);
  });

  test('POST: создание → 201; владелец берётся из JWT, а не из тела запроса', async () => {
    const res = await api().post('/api/builds').set(bearer(tokenA)).send(body({ userId: userB.id }));
    expect(res.status).toBe(201);
    const ownerId = (await prisma.user.findUnique({ where: { email: 'a@test.kz' } })).id;
    expect(res.body.data.userId).toBe(ownerId);
    expect(res.body.data.userId).not.toBe(userB.id);
    expect(res.body.data.items.length).toBe(ids.length);
    expect(res.body.data.items[0].component.category.slug).toBeDefined(); // связанные данные
    expect(res.body.data.totalPrice).toBeGreaterThan(0);
    expect(res.body.data.analysis.compatibility.compatible).toBe(true);
    expect(res.body.data.performanceScore).toBeGreaterThan(0);
    buildId = res.body.data.id;
  });

  test('итоговая стоимость считается на сервере (priceAtCreation фиксируется)', async () => {
    const row = await prisma.build.findUnique({ where: { id: buildId }, include: { items: true } });
    const sum = row.items.reduce((s, i) => s + Number(i.priceAtCreation), 0);
    expect(Number(row.totalPrice)).toBe(sum);
  });

  test('POST: неполная сборка → 400 INCOMPLETE_BUILD', async () => {
    const res = await api().post('/api/builds').set(bearer(tokenA)).send(body({ componentIds: ids.slice(0, 2) }));
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INCOMPLETE_BUILD');
  });

  test('POST: несовместимая сборка → 400 INCOMPATIBLE_BUILD', async () => {
    // заменяем процессор на Intel (сокет LGA1700) при плате AM4/AM5
    const cpuId = ids.find((id) => id); // первый — CPU (порядок CATEGORY_ORDER)
    const intel = await prisma.component.findFirst({ where: { name: 'Intel Core i9-14900K (Tray)' } });
    const amdCpuCurrent = await prisma.component.findUnique({ where: { id: cpuId }, include: { category: true } });
    expect(amdCpuCurrent.category.slug).toBe('cpu');
    if (amdCpuCurrent.specifications.socket !== 'LGA1700') {
      const res = await api().post('/api/builds').set(bearer(tokenA)).send(body({ componentIds: [intel.id, ...ids.slice(1)] }));
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('INCOMPATIBLE_BUILD');
      expect(res.body.error.details.errors.join(' ')).toMatch(/Сокет/);
    }
  });

  test('POST: валидация (нет name, неизвестный purpose, несуществующий компонент)', async () => {
    expect((await api().post('/api/builds').set(bearer(tokenA)).send(body({ name: '' }))).status).toBe(400);
    expect((await api().post('/api/builds').set(bearer(tokenA)).send(body({ purpose: 'mining' }))).status).toBe(400);
    expect((await api().post('/api/builds').set(bearer(tokenA)).send(body({ componentIds: [...ids, 999999] }))).status).toBe(400);
  });

  test('GET список: пользователь видит только свои сборки', async () => {
    await api().post('/api/builds').set(bearer(tokenB)).send(body({ name: 'Сборка B' }));
    const a = await api().get('/api/builds').set(bearer(tokenA));
    expect(a.status).toBe(200);
    expect(a.body.data.map((b) => b.name)).toEqual(['Моя сборка']);
    const b = await api().get('/api/builds').set(bearer(tokenB));
    expect(b.body.data.map((x) => x.name)).toEqual(['Сборка B']);
  });

  test('GET /builds/:id → 200 для владельца', async () => {
    const res = await api().get(`/api/builds/${buildId}`).set(bearer(tokenA));
    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(buildId);
  });

  test('PATCH: изменение названия и описания → 200', async () => {
    const res = await api().patch(`/api/builds/${buildId}`).set(bearer(tokenA)).send({ name: 'Новое имя', description: 'Обновлено' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Новое имя', description: 'Обновлено' });
  });

  test('PATCH: замена состава проходит проверку совместимости', async () => {
    const bad = await api().patch(`/api/builds/${buildId}`).set(bearer(tokenA)).send({ componentIds: ids.slice(0, 3) });
    expect(bad.status).toBe(400);
    const good = await api().patch(`/api/builds/${buildId}`).set(bearer(tokenA)).send({ componentIds: ids });
    expect(good.status).toBe(200);
  });

  test('PATCH: нельзя подменить владельца через тело', async () => {
    const res = await api().patch(`/api/builds/${buildId}`).set(bearer(tokenA)).send({ userId: userB.id, name: 'Угон' });
    expect(res.status).toBe(200);
    const row = await prisma.build.findUnique({ where: { id: buildId } });
    expect(row.userId).not.toBe(userB.id);
  });

  test('чужая сборка: GET / PATCH / DELETE → 403', async () => {
    expect((await api().get(`/api/builds/${buildId}`).set(bearer(tokenB))).status).toBe(403);
    expect((await api().patch(`/api/builds/${buildId}`).set(bearer(tokenB)).send({ name: 'Взлом' })).status).toBe(403);
    expect((await api().delete(`/api/builds/${buildId}`).set(bearer(tokenB))).status).toBe(403);
    expect(await prisma.build.findUnique({ where: { id: buildId } })).not.toBeNull();
  });

  test('администратор видит чужие сборки и список scope=all', async () => {
    expect((await api().get(`/api/builds/${buildId}`).set(bearer(adminToken))).status).toBe(200);
    const all = await api().get('/api/builds?scope=all').set(bearer(adminToken));
    expect(all.status).toBe(200);
    expect(all.body.data.length).toBe(2);
    expect(all.body.data[0].user.email).toBeDefined();
  });

  test('сборка не найдена → 404', async () => {
    expect((await api().get('/api/builds/999999').set(bearer(tokenA))).status).toBe(404);
  });

  test('DELETE: владелец удаляет сборку и её позиции удаляются каскадом', async () => {
    expect((await api().delete(`/api/builds/${buildId}`).set(bearer(tokenA))).status).toBe(200);
    expect((await api().get(`/api/builds/${buildId}`).set(bearer(tokenA))).status).toBe(404);
    expect(await prisma.buildItem.count({ where: { buildId } })).toBe(0);
  });
});

describe('Сравнение сборок', () => {
  test('POST /builds/compare возвращает структуру для 2–3 сборок', async () => {
    const mk = async (budget, tier) => {
      const { ids: i } = await recommendedComponentIds(budget, 'gaming', tier);
      const r = await api().post('/api/builds').set(bearer(tokenA)).send({ name: `Сборка ${budget}`, budget, purpose: 'gaming', componentIds: i });
      return r.body.data.id;
    };
    const a = await mk(400000, 'balanced');
    const b = await mk(900000, 'max');
    const res = await api().post('/api/builds/compare').set(bearer(tokenA)).send({ buildIds: [a, b] });
    expect(res.status).toBe(200);
    expect(res.body.data.builds).toHaveLength(2);
    expect(res.body.data.builds[0].items.cpu.name).toBeDefined();
    expect(res.body.data.summary.highestPerformanceBuildId).toBe(b);
    expect(res.body.data.summary.lowestPriceBuildId).toBe(a);
  });

  test('меньше двух или больше трёх ID → 400; чужая сборка → 403', async () => {
    expect((await api().post('/api/builds/compare').set(bearer(tokenA)).send({ buildIds: [1] })).status).toBe(400);
    expect((await api().post('/api/builds/compare').set(bearer(tokenA)).send({ buildIds: [1, 2, 3, 4] })).status).toBe(400);
    const mine = await prisma.build.findFirst({ where: { user: { email: 'a@test.kz' } } });
    const theirs = await prisma.build.findFirst({ where: { user: { email: 'b@test.kz' } } });
    const res = await api().post('/api/builds/compare').set(bearer(tokenA)).send({ buildIds: [mine.id, theirs.id] });
    expect(res.status).toBe(403);
  });
});
