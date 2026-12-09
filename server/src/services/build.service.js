import { prisma } from '../config/prisma.js';
import { badRequest, forbidden, notFound } from '../utils/errors.js';
import { PURPOSE_LABELS, CATEGORY_ORDER } from '../utils/constants.js';
import { analyzeParts, toPlain } from './configurator.service.js';
import { valuePer100k } from './performance.service.js';

const itemsInclude = { include: { component: { include: { category: true } } }, orderBy: { id: 'asc' } };

const num = (d) => Number(d);

/** Преобразует запись Prisma в ответ API + расчётные поля (оценка, совместимость) */
function present(build, { withAnalysis = false } = {}) {
  const components = build.items.map((i) => toPlain(i.component));
  const analysis = analyzeParts(components, build.purpose);
  const totalPrice = num(build.totalPrice);
  const performance = analysis.performance ? { ...analysis.performance, valuePer100k: valuePer100k(analysis.performance.score, totalPrice) } : null;
  const result = {
    id: build.id,
    userId: build.userId,
    ...(build.user ? { user: build.user } : {}),
    name: build.name,
    budget: num(build.budget),
    purpose: build.purpose,
    purposeLabel: PURPOSE_LABELS[build.purpose],
    totalPrice,
    description: build.description,
    createdAt: build.createdAt,
    updatedAt: build.updatedAt,
    performanceScore: performance?.score ?? null,
    items: build.items.map((i) => ({
      id: i.id,
      quantity: i.quantity,
      priceAtCreation: num(i.priceAtCreation),
      component: toPlain(i.component),
    })),
  };
  if (withAnalysis) {
    result.analysis = { performance, compatibility: analysis.compatibility };
  }
  return result;
}

function assertOwnerOrAdmin(build, user) {
  if (build.userId !== user.id && user.role !== 'admin') {
    throw forbidden('Доступ запрещён: это чужая сборка');
  }
}

/** Загружает комплектующие, проверяет полноту и совместимость. Возвращает plain-компоненты. */
async function resolveComponents(componentIds) {
  const ids = [...new Set(componentIds)];
  if (ids.length !== componentIds.length) throw badRequest('Список componentIds содержит повторы');
  const rows = await prisma.component.findMany({ where: { id: { in: ids } }, include: { category: true } });
  if (rows.length !== ids.length) {
    const found = new Set(rows.map((r) => r.id));
    throw badRequest('Некоторые комплектующие не найдены', { missingIds: ids.filter((i) => !found.has(i)) });
  }
  const components = rows.map(toPlain);
  return components;
}

function assertValidBuild(components, purpose) {
  const analysis = analyzeParts(components, purpose);
  if (analysis.duplicates.length) {
    throw badRequest('В сборке может быть только одно комплектующее каждой категории', { categories: analysis.duplicates }, 'INVALID_BUILD');
  }
  const { compatibility } = analysis;
  if (!compatibility.complete) {
    throw badRequest('Сборка неполная: не хватает обязательных комплектующих', { missing: compatibility.missing }, 'INCOMPLETE_BUILD');
  }
  if (!compatibility.compatible) {
    throw badRequest('Комплектующие несовместимы', { errors: compatibility.errors }, 'INCOMPATIBLE_BUILD');
  }
  return analysis;
}

export async function create(userId, data) {
  const components = await resolveComponents(data.componentIds);
  const analysis = assertValidBuild(components, data.purpose);
  const build = await prisma.build.create({
    data: {
      userId, // из проверенного JWT (req.user.id), а не из тела запроса
      name: data.name,
      budget: data.budget,
      purpose: data.purpose,
      description: data.description ?? null,
      totalPrice: analysis.totalPrice, // считается на сервере по актуальным ценам
      items: { create: components.map((c) => ({ componentId: c.id, quantity: 1, priceAtCreation: c.price })) },
    },
    include: { items: itemsInclude },
  });
  return present(build, { withAnalysis: true });
}

export async function list(user, q) {
  if (q.scope === 'all' && user.role !== 'admin') throw forbidden('Просмотр всех сборок доступен только администратору');
  const where = {
    ...(q.scope === 'all' ? {} : { userId: user.id }),
    ...(q.purpose ? { purpose: q.purpose } : {}),
  };
  const [total, rows] = await prisma.$transaction([
    prisma.build.count({ where }),
    prisma.build.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: { items: itemsInclude, ...(q.scope === 'all' ? { user: { select: { id: true, name: true, email: true } } } : {}) },
    }),
  ]);
  return { data: rows.map((b) => present(b)), meta: { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) } };
}

export async function getById(id, user) {
  const build = await prisma.build.findUnique({
    where: { id },
    include: { items: itemsInclude, user: { select: { id: true, name: true, email: true } } },
  });
  if (!build) throw notFound('Сборка не найдена');
  assertOwnerOrAdmin(build, user);
  return present(build, { withAnalysis: true });
}

export async function update(id, user, data) {
  const current = await prisma.build.findUnique({ where: { id }, include: { items: itemsInclude } });
  if (!current) throw notFound('Сборка не найдена');
  assertOwnerOrAdmin(current, user);

  const { componentIds, ...fields } = data;
  const purpose = fields.purpose ?? current.purpose;
  let itemsOps = {};
  let totalPrice;
  if (componentIds) {
    const components = await resolveComponents(componentIds);
    const analysis = assertValidBuild(components, purpose);
    totalPrice = analysis.totalPrice;
    itemsOps = { items: { deleteMany: {}, create: components.map((c) => ({ componentId: c.id, quantity: 1, priceAtCreation: c.price })) } };
  }
  const build = await prisma.build.update({
    where: { id },
    data: { ...fields, ...(totalPrice !== undefined && { totalPrice }), ...itemsOps },
    include: { items: itemsInclude },
  });
  return present(build, { withAnalysis: true });
}

export async function remove(id, user) {
  const build = await prisma.build.findUnique({ where: { id }, select: { id: true, userId: true } });
  if (!build) throw notFound('Сборка не найдена');
  assertOwnerOrAdmin(build, user);
  await prisma.build.delete({ where: { id } });
}

/** POST /api/builds/compare — структурированные данные для сравнения 2–3 сборок */
export async function compare(user, buildIds) {
  const rows = await prisma.build.findMany({ where: { id: { in: buildIds } }, include: { items: itemsInclude } });
  const found = new Map(rows.map((r) => [r.id, r]));
  const missing = buildIds.filter((i) => !found.has(i));
  if (missing.length) throw notFound(`Сборки не найдены: ${missing.join(', ')}`);
  rows.forEach((r) => assertOwnerOrAdmin(r, user));

  const builds = buildIds.map((id) => {
    const b = present(found.get(id));
    const items = {};
    for (const it of b.items) {
      const c = it.component;
      items[c.category.slug] = { id: c.id, name: c.name, manufacturer: c.manufacturer, price: it.priceAtCreation, specifications: c.specifications };
    }
    return {
      id: b.id,
      name: b.name,
      purpose: b.purpose,
      purposeLabel: b.purposeLabel,
      budget: b.budget,
      totalPrice: b.totalPrice,
      performanceScore: b.performanceScore,
      valuePer100k: b.performanceScore === null ? null : valuePer100k(b.performanceScore, b.totalPrice),
      items,
    };
  });

  const best = (key, dir) => {
    const valid = builds.filter((b) => b[key] !== null);
    if (!valid.length) return null;
    return valid.reduce((a, b) => (dir === 'min' ? (b[key] < a[key] ? b : a) : b[key] > a[key] ? b : a)).id;
  };
  return {
    categories: CATEGORY_ORDER,
    builds,
    summary: { lowestPriceBuildId: best('totalPrice', 'min'), highestPerformanceBuildId: best('performanceScore', 'max'), bestValueBuildId: best('valuePer100k', 'max') },
  };
}
