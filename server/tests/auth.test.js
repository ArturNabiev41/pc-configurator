import { api, bearer, createUser, prisma, resetDb, tokenFor } from './helpers.js';

beforeAll(() => resetDb({ catalog: false }));
afterAll(() => prisma.$disconnect());

const valid = { name: 'Алия', email: 'aliya@example.com', password: 'Strong123' };

describe('Регистрация', () => {
  test('успешная регистрация возвращает 201, JWT и не раскрывает passwordHash', async () => {
    const res = await api().post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user).toMatchObject({ name: 'Алия', email: 'aliya@example.com', role: 'user' });
    expect(JSON.stringify(res.body)).not.toMatch(/passwordHash|\$argon2/);
  });

  test('пароль хранится в виде хеша Argon2id, а не открытым текстом', async () => {
    const row = await prisma.user.findUnique({ where: { email: valid.email } });
    expect(row.passwordHash).toMatch(/^\$argon2id\$/);
    expect(row.passwordHash).not.toContain(valid.password);
  });

  test('нельзя назначить себе роль admin через тело запроса', async () => {
    const res = await api().post('/api/auth/register').send({ name: 'Хакер', email: 'hacker@example.com', password: 'Strong123', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('user');
    const row = await prisma.user.findUnique({ where: { email: 'hacker@example.com' } });
    expect(row.role).toBe('user');
  });

  test('повторный email → 409', async () => {
    const res = await api().post('/api/auth/register').send(valid);
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('EMAIL_TAKEN');
  });

  test('email без учёта регистра считается тем же → 409', async () => {
    const res = await api().post('/api/auth/register').send({ ...valid, email: 'ALIYA@example.com' });
    // email приводится к нижнему регистру на этапе валидации: либо 409, либо 400 — но не 201
    expect([400, 409]).toContain(res.status);
  });

  test.each([
    ['некорректный email', { ...valid, email: 'not-an-email' }],
    ['короткий пароль', { ...valid, email: 'a1@example.com', password: 'a1' }],
    ['пароль без цифры', { ...valid, email: 'a2@example.com', password: 'OnlyLetters' }],
    ['короткое имя', { ...valid, email: 'a3@example.com', name: 'A' }],
    ['пустое тело', {}],
  ])('валидация: %s → 400', async (_n, body) => {
    const res = await api().post('/api/auth/register').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  test('некорректный JSON → 400', async () => {
    const res = await api().post('/api/auth/register').set('Content-Type', 'application/json').send('{"name": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('Вход и JWT', () => {
  test('успешный вход возвращает токен', async () => {
    const res = await api().post('/api/auth/login').send({ email: valid.email, password: valid.password });
    expect(res.status).toBe(200);
    expect(res.body.accessToken).toEqual(expect.any(String));
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test('неверный пароль → 401', async () => {
    const res = await api().post('/api/auth/login').send({ email: valid.email, password: 'WrongPass1' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('несуществующий пользователь → 401 с тем же сообщением', async () => {
    const res = await api().post('/api/auth/login').send({ email: 'nobody@example.com', password: 'Whatever123' });
    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Неверный email или пароль');
  });

  test('GET /auth/me с валидным токеном → 200', async () => {
    const token = await tokenFor(valid.email, valid.password);
    const res = await api().get('/api/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe(valid.email);
    expect(res.body.user.passwordHash).toBeUndefined();
  });

  test('запрос без JWT → 401', async () => {
    const res = await api().get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('некорректный JWT → 401', async () => {
    const res = await api().get('/api/auth/me').set(bearer('this.is.not-a-jwt'));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('INVALID_TOKEN');
  });

  test('токен, подписанный другим секретом, отклоняется → 401', async () => {
    const jwt = (await import('jsonwebtoken')).default;
    const forged = jwt.sign({ role: 'admin' }, 'another-secret-another-secret', { subject: '1' });
    const res = await api().get('/api/auth/me').set(bearer(forged));
    expect(res.status).toBe(401);
  });

  test('токен без схемы Bearer → 401', async () => {
    const token = await tokenFor(valid.email, valid.password);
    const res = await api().get('/api/auth/me').set({ Authorization: token });
    expect(res.status).toBe(401);
  });

  test('токен удалённого пользователя → 401', async () => {
    await createUser({ email: 'temp@example.com' });
    const token = await tokenFor('temp@example.com');
    await prisma.user.delete({ where: { email: 'temp@example.com' } });
    const res = await api().get('/api/auth/me').set(bearer(token));
    expect(res.status).toBe(401);
  });
});
