import { prisma } from '../config/prisma.js';
import { PURPOSE_LABELS } from '../utils/constants.js';
import { publicUser } from './auth.service.js';

export async function publicStats() {
  const [components, categories, builds, users] = await Promise.all([
    prisma.component.count(),
    prisma.category.count(),
    prisma.build.count(),
    prisma.user.count(),
  ]);
  return { components, categories, builds, users };
}

export async function adminStats() {
  const [totals, categories, byPurpose, avgBuild, avgComponent, recentBuilds, recentUsers] = await Promise.all([
    publicStats(),
    prisma.category.findMany({ orderBy: { id: 'asc' }, select: { id: true, name: true, slug: true, _count: { select: { components: true } } } }),
    prisma.build.groupBy({ by: ['purpose'], _count: { _all: true }, _avg: { totalPrice: true } }),
    prisma.build.aggregate({ _avg: { totalPrice: true } }),
    prisma.component.aggregate({ _avg: { price: true } }),
    prisma.build.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { id: true, name: true, totalPrice: true, purpose: true, createdAt: true, user: { select: { name: true, email: true } } } }),
    prisma.user.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
  ]);
  return {
    totals,
    componentsByCategory: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, count: c._count.components })),
    buildsByPurpose: byPurpose.map((p) => ({ purpose: p.purpose, label: PURPOSE_LABELS[p.purpose], count: p._count._all, averageTotalPrice: Number(p._avg.totalPrice) })),
    averageBuildPrice: avgBuild._avg.totalPrice === null ? 0 : Number(avgBuild._avg.totalPrice),
    averageComponentPrice: avgComponent._avg.price === null ? 0 : Number(avgComponent._avg.price),
    recentBuilds,
    recentUsers: recentUsers.map(publicUser),
  };
}

export async function listUsers({ page, limit }) {
  const [total, rows] = await prisma.$transaction([
    prisma.user.count(),
    prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { _count: { select: { builds: true } } },
    }),
  ]);
  return {
    data: rows.map((u) => ({ ...publicUser(u), buildsCount: u._count.builds })),
    meta: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  };
}
