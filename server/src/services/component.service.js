import { prisma } from '../config/prisma.js';
import { badRequest, conflict, notFound } from '../utils/errors.js';
import { validateSpecifications } from '../validators/specifications.js';

const categorySelect = { select: { id: true, name: true, slug: true } };

const ORDER = {
  price_asc: [{ price: 'asc' }, { id: 'asc' }],
  price_desc: [{ price: 'desc' }, { id: 'asc' }],
  name_asc: [{ name: 'asc' }],
  name_desc: [{ name: 'desc' }],
  newest: [{ createdAt: 'desc' }, { id: 'desc' }],
};

export async function list(q) {
  const where = {};
  if (q.q) {
    where.OR = [{ name: { contains: q.q, mode: 'insensitive' } }, { manufacturer: { contains: q.q, mode: 'insensitive' } }];
  }
  if (q.category) where.category = { slug: q.category };
  if (q.categoryId) where.categoryId = q.categoryId;
  if (q.manufacturer) where.manufacturer = { equals: q.manufacturer, mode: 'insensitive' };
  if (q.minPrice !== undefined || q.maxPrice !== undefined) {
    where.price = { ...(q.minPrice !== undefined && { gte: q.minPrice }), ...(q.maxPrice !== undefined && { lte: q.maxPrice }) };
  }

  const [total, data] = await prisma.$transaction([
    prisma.component.count({ where }),
    prisma.component.findMany({
      where,
      orderBy: ORDER[q.sort],
      skip: (q.page - 1) * q.limit,
      take: q.limit,
      include: { category: categorySelect }, // связанная сущность
    }),
  ]);
  return { data, meta: { page: q.page, limit: q.limit, total, totalPages: Math.max(1, Math.ceil(total / q.limit)) } };
}

export async function getById(id) {
  const row = await prisma.component.findUnique({
    where: { id },
    include: { category: categorySelect, _count: { select: { buildItems: true } } },
  });
  if (!row) throw notFound('Комплектующее не найдено');
  const { _count, ...rest } = row;
  return { ...rest, usedInBuilds: _count.buildItems };
}

export async function manufacturers(categorySlug) {
  const rows = await prisma.component.findMany({
    where: categorySlug ? { category: { slug: categorySlug } } : {},
    distinct: ['manufacturer'],
    select: { manufacturer: true },
    orderBy: { manufacturer: 'asc' },
  });
  return rows.map((r) => r.manufacturer);
}

// Популярные: чаще всего встречаются в сохранённых сборках (при равенстве — более дорогие флагманы)
export async function popular(limit) {
  const rows = await prisma.component.findMany({
    orderBy: [{ buildItems: { _count: 'desc' } }, { price: 'desc' }],
    take: limit,
    include: { category: categorySelect, _count: { select: { buildItems: true } } },
  });
  return rows.map(({ _count, ...c }) => ({ ...c, usedInBuilds: _count.buildItems }));
}

async function loadCategory(categoryId) {
  const category = await prisma.category.findUnique({ where: { id: categoryId } });
  if (!category) throw badRequest('Категория с указанным categoryId не найдена', [{ field: 'categoryId', message: 'Категория не существует' }]);
  return category;
}

function assertSpecs(category, specifications) {
  const errors = validateSpecifications(category.slug, specifications);
  if (errors.length) throw badRequest(`Некорректные характеристики для категории «${category.name}»`, errors, 'VALIDATION_ERROR');
}

export async function create(data) {
  const category = await loadCategory(data.categoryId);
  assertSpecs(category, data.specifications);
  return prisma.component.create({ data, include: { category: categorySelect } });
}

export async function update(id, data) {
  const current = await prisma.component.findUnique({ where: { id } });
  if (!current) throw notFound('Комплектующее не найдено');
  if (data.categoryId !== undefined || data.specifications !== undefined) {
    const category = await loadCategory(data.categoryId ?? current.categoryId);
    assertSpecs(category, data.specifications ?? current.specifications);
  }
  return prisma.component.update({ where: { id }, data, include: { category: categorySelect } });
}

export async function remove(id) {
  const row = await prisma.component.findUnique({ where: { id }, include: { _count: { select: { buildItems: true } } } });
  if (!row) throw notFound('Комплектующее не найдено');
  if (row._count.buildItems > 0) {
    throw conflict(`Нельзя удалить: комплектующее используется в сборках (${row._count.buildItems}).`);
  }
  await prisma.component.delete({ where: { id } });
}
