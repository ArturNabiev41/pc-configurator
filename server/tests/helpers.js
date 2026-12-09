import request from 'supertest';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/services/auth.service.js';
import { seedCatalog } from '../prisma/seed.js';

export const app = createApp();
export const api = () => request(app);
export { prisma };

export async function resetDb({ catalog = true } = {}) {
  await prisma.$executeRawUnsafe('TRUNCATE "BuildItem","Build","Component","Category","User" RESTART IDENTITY CASCADE');
  if (catalog) await seedCatalog();
}

export async function createUser({ name = 'Test User', email, password = 'Passw0rdTest', role = 'user' }) {
  const passwordHash = await hashPassword(password);
  return prisma.user.create({ data: { name, email, passwordHash, role } });
}

export async function tokenFor(email, password = 'Passw0rdTest') {
  const res = await api().post('/api/auth/login').send({ email, password });
  if (res.status !== 200) throw new Error(`login failed: ${res.status} ${JSON.stringify(res.body)}`);
  return res.body.accessToken;
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

/** Возвращает ID комплектующих лучшей сборки, подобранной алгоритмом (гарантированно совместимой) */
export async function recommendedComponentIds(budget = 400000, purpose = 'gaming', tier = 'balanced') {
  const res = await api().post('/api/configurator/recommend').send({ budget, purpose });
  const build = res.body.builds.find((b) => b.tier === tier) ?? res.body.builds[0];
  return { ids: build.items.map((i) => i.component.id), build };
}
