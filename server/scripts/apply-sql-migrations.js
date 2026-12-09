// Применяет SQL-файлы из prisma/migrations напрямую через драйвер pg.
// Нужен как запасной вариант, когда `prisma migrate deploy` недоступен
// (например, нет доступа к binaries.prisma.sh). Основной способ: npx prisma migrate deploy.
// Использование: node scripts/apply-sql-migrations.js [--reset]
import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'prisma', 'migrations');
const reset = process.argv.includes('--reset');
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  if (reset) {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
  }
  const folders = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isDirectory()).sort();
  for (const f of folders) {
    const sql = fs.readFileSync(path.join(dir, f, 'migration.sql'), 'utf8');
    await client.query(sql);
    console.log(`Применена миграция: ${f}`);
  }
} finally {
  await client.end();
}
