import 'dotenv/config';
import { defineConfig } from 'prisma/config';

// Prisma 7: адрес БД и команда seed описываются здесь, а не в schema.prisma
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
    seed: 'node prisma/seed.js',
  },
  datasource: {
    url: process.env.DATABASE_URL ?? '',
  },
});
