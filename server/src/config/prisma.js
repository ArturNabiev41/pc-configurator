import { PrismaClient, Prisma } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { env } from './env.js';

// Деньги хранятся как Decimal(12,2). В JSON-ответах отдаём числом, а не строкой.
Prisma.Decimal.prototype.toJSON = function toJSON() {
  return this.toNumber();
};

const adapter = new PrismaPg({ connectionString: env.DATABASE_URL });
export const prisma = new PrismaClient({ adapter });
export { Prisma };
