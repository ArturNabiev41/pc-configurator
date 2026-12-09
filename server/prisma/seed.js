// Идемпотентный seed: повторный запуск не создаёт дубликатов (upsert по уникальным ключам).
// Запуск: npm run db:seed   (или автоматически: npx prisma migrate reset)
import 'dotenv/config';
import { fileURLToPath } from 'node:url';
import { prisma } from '../src/config/prisma.js';
import { hashPassword } from '../src/services/auth.service.js';
import { recommend } from '../src/services/configurator.service.js';
import * as buildService from '../src/services/build.service.js';
import { validateSpecifications } from '../src/validators/specifications.js';
import { categories, components } from './seed-data.js';

export async function seedCatalog() {
  const bySlug = {};
  for (const c of categories) {
    bySlug[c.slug] = await prisma.category.upsert({ where: { slug: c.slug }, update: { name: c.name, description: c.description }, create: c });
  }
  for (const item of components) {
    const errors = validateSpecifications(item.slug, item.specifications);
    if (errors.length) throw new Error(`Seed: некорректные характеристики «${item.name}»: ${JSON.stringify(errors)}`);
    const categoryId = bySlug[item.slug].id;
    const data = { manufacturer: item.manufacturer, price: item.price, specifications: item.specifications, description: item.description, imageUrl: item.imageUrl };
    await prisma.component.upsert({
      where: { categoryId_name: { categoryId, name: item.name } },
      update: data,
      create: { ...data, name: item.name, categoryId },
    });
  }
  return { categories: categories.length, components: components.length };
}

async function upsertUser({ name, email, password, role }) {
  if (!email || !password) return null;
  const passwordHash = await hashPassword(password);
  // role/passwordHash обновляются только при создании, существующие данные не затираются
  return prisma.user.upsert({ where: { email: email.toLowerCase() }, update: {}, create: { name, email: email.toLowerCase(), passwordHash, role } });
}

export async function seedUsers() {
  const dev = process.env.NODE_ENV !== 'production';
  const admin = await upsertUser({
    name: process.env.ADMIN_NAME || 'Администратор',
    email: process.env.ADMIN_EMAIL || (dev ? 'admin@pcconfigurator.kz' : undefined),
    password: process.env.ADMIN_PASSWORD || (dev ? 'ChangeMe_Admin123' : undefined),
    role: 'admin',
  });
  const demo = await upsertUser({
    name: process.env.DEMO_USER_NAME || 'Демо Пользователь',
    email: process.env.DEMO_USER_EMAIL || (dev ? 'user@pcconfigurator.kz' : undefined),
    password: process.env.DEMO_USER_PASSWORD || (dev ? 'ChangeMe_User123' : undefined),
    role: 'user',
  });
  return { admin, demo };
}

// Демонстрационные сборки пользователя user (создаются один раз, через тот же алгоритм подбора)
export async function seedDemoBuilds(demoUser) {
  if (!demoUser) return 0;
  const existing = await prisma.build.count({ where: { userId: demoUser.id } });
  if (existing > 0) return 0;
  const samples = [
    { budget: 350000, purpose: 'gaming', tier: 'balanced', name: 'Игровой ПК за 350 000 ₸' },
    { budget: 500000, purpose: 'programming', tier: 'balanced', name: 'Рабочая станция для разработки' },
  ];
  let n = 0;
  for (const s of samples) {
    const { builds } = await recommend({ budget: s.budget, purposes: [s.purpose] });
    const pick = builds.find((b) => b.tier === s.tier) ?? builds[0];
    await buildService.create(demoUser.id, {
      name: s.name,
      budget: s.budget,
      purpose: s.purpose,
      description: `Создано автоматически (${pick.title}).`,
      componentIds: pick.items.map((i) => i.component.id),
    });
    n += 1;
  }
  return n;
}

// Старый демонстрационный каталог (с условными ценами) помечен imageUrl вида /assets/img/<slug>.svg.
// Он удаляется, если не используется в сборках обычных пользователей; демо-сборки демо-пользователя пересоздаются.
export async function removeLegacyDemoCatalog() {
  const legacy = await prisma.component.findMany({ where: { imageUrl: { in: categories.map((c) => `/assets/img/${c.slug}.svg`) } }, select: { id: true } });
  if (!legacy.length) return 0;
  const ids = legacy.map((c) => c.id);
  const demoEmail = (process.env.DEMO_USER_EMAIL || 'user@pcconfigurator.kz').toLowerCase();
  const demoUser = await prisma.user.findUnique({ where: { email: demoEmail } });
  if (demoUser) await prisma.build.deleteMany({ where: { userId: demoUser.id, items: { some: { componentId: { in: ids } } } } });
  const used = await prisma.buildItem.findMany({ where: { componentId: { in: ids } }, select: { componentId: true } });
  const usedIds = new Set(used.map((u) => u.componentId));
  const removable = ids.filter((id) => !usedIds.has(id));
  const res = await prisma.component.deleteMany({ where: { id: { in: removable } } });
  return res.count;
}

export async function main() {
  const cat = await seedCatalog();
  const removed = await removeLegacyDemoCatalog();
  if (removed) console.log(`Удалено старых демонстрационных комплектующих: ${removed}`);
  const { admin, demo } = await seedUsers();
  const builds = await seedDemoBuilds(demo);
  console.log(`Seed выполнен: категорий ${cat.categories}, комплектующих ${cat.components}, администратор: ${admin ? admin.email : 'не создан'}, демо-пользователь: ${demo ? demo.email : 'не создан'}, новых демо-сборок: ${builds}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main()
    .catch((e) => {
      console.error(e);
      process.exitCode = 1;
    })
    .finally(() => prisma.$disconnect());
}
