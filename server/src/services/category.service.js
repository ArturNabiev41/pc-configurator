import { prisma } from '../config/prisma.js';
import { conflict, notFound } from '../utils/errors.js';

const withCount = { _count: { select: { components: true } } };
const shape = ({ _count, ...c }) => ({ ...c, componentsCount: _count.components });

export async function list() {
  const rows = await prisma.category.findMany({ orderBy: { id: 'asc' }, include: withCount });
  return rows.map(shape);
}

// Связанные данные: категория + первые комплектующие (Prisma include/select)
export async function getById(id) {
  const row = await prisma.category.findUnique({
    where: { id },
    include: {
      ...withCount,
      components: { select: { id: true, name: true, manufacturer: true, price: true, imageUrl: true }, orderBy: { price: 'asc' }, take: 50 },
    },
  });
  if (!row) throw notFound('Категория не найдена');
  return shape(row);
}

export async function create(data) {
  const row = await prisma.category.create({ data, include: withCount });
  return shape(row);
}

export async function update(id, data) {
  await getById(id);
  const row = await prisma.category.update({ where: { id }, data, include: withCount });
  return shape(row);
}

export async function remove(id) {
  const row = await prisma.category.findUnique({ where: { id }, include: withCount });
  if (!row) throw notFound('Категория не найдена');
  if (row._count.components > 0) {
    throw conflict(`Нельзя удалить категорию: в ней ${row._count.components} комплектующих. Сначала удалите или перенесите их.`);
  }
  await prisma.category.delete({ where: { id } });
}
