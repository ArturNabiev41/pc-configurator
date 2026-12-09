import { api, bearer, createUser, prisma, resetDb, tokenFor } from './helpers.js';

let userToken;
let adminToken;

beforeAll(async () => {
  await resetDb();
  await createUser({ email: 'user@test.kz', role: 'user' });
  await createUser({ email: 'admin@test.kz', role: 'admin' });
  userToken = await tokenFor('user@test.kz');
  adminToken = await tokenFor('admin@test.kz');
});
afterAll(() => prisma.$disconnect());

describe('Разграничение доступа guest / user / admin', () => {
  test('guest: каталог, категории и конкретный товар доступны без токена', async () => {
    expect((await api().get('/api/components')).status).toBe(200);
    expect((await api().get('/api/categories')).status).toBe(200);
    expect((await api().get('/api/components/1')).status).toBe(200);
  });

  test('guest: создание комплектующего → 401', async () => {
    const res = await api().post('/api/components').send({});
    expect(res.status).toBe(401);
  });

  test('user: POST /components (admin endpoint) → 403', async () => {
    const res = await api().post('/api/components').set(bearer(userToken)).send({ name: 'X', manufacturer: 'Y', categoryId: 1, price: 1, specifications: {} });
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  test('user: PATCH и DELETE комплектующего → 403', async () => {
    expect((await api().patch('/api/components/1').set(bearer(userToken)).send({ price: 1000 })).status).toBe(403);
    expect((await api().delete('/api/components/1').set(bearer(userToken))).status).toBe(403);
  });

  test('user: управление категориями и админ-панель → 403', async () => {
    expect((await api().post('/api/categories').set(bearer(userToken)).send({ name: 'Мониторы', slug: 'monitor' })).status).toBe(403);
    expect((await api().get('/api/admin/stats').set(bearer(userToken))).status).toBe(403);
    expect((await api().get('/api/admin/users').set(bearer(userToken))).status).toBe(403);
  });

  test('user: просмотр всех сборок (scope=all) → 403', async () => {
    const res = await api().get('/api/builds?scope=all').set(bearer(userToken));
    expect(res.status).toBe(403);
  });

  test('admin: статистика и список пользователей доступны, passwordHash не раскрывается', async () => {
    const stats = await api().get('/api/admin/stats').set(bearer(adminToken));
    expect(stats.status).toBe(200);
    expect(stats.body.data.totals.components).toBeGreaterThanOrEqual(80);
    const users = await api().get('/api/admin/users').set(bearer(adminToken));
    expect(users.status).toBe(200);
    expect(users.body.data.length).toBe(2);
    expect(JSON.stringify(users.body)).not.toMatch(/passwordHash|argon2/);
  });

  test('admin: полный CRUD категории', async () => {
    const created = await api().post('/api/categories').set(bearer(adminToken)).send({ name: 'Мониторы', slug: 'monitor', description: 'Дисплеи' });
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    const dup = await api().post('/api/categories').set(bearer(adminToken)).send({ name: 'Мониторы 2', slug: 'monitor' });
    expect(dup.status).toBe(409);
    const upd = await api().patch(`/api/categories/${id}`).set(bearer(adminToken)).send({ description: 'Мониторы и дисплеи' });
    expect(upd.status).toBe(200);
    expect(upd.body.data.description).toBe('Мониторы и дисплеи');
    const one = await api().get(`/api/categories/${id}`);
    expect(one.status).toBe(200);
    expect(one.body.data.components).toEqual([]);
    expect((await api().delete(`/api/categories/${id}`).set(bearer(adminToken))).status).toBe(200);
    expect((await api().get(`/api/categories/${id}`)).status).toBe(404);
  });

  test('admin: категорию с комплектующими удалить нельзя → 409', async () => {
    const res = await api().delete('/api/categories/1').set(bearer(adminToken));
    expect(res.status).toBe(409);
  });
});
