// Перед тестами пересоздаёт схему тестовой БД и применяет SQL-миграции из prisma/migrations.
// Работает через драйвер pg, поэтому не зависит от доступности бинарников Prisma.
const fs = require('node:fs');
const path = require('node:path');

module.exports = async () => {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error('Не задан TEST_DATABASE_URL (см. .env.example). Тесты очищают базу и не должны запускаться на рабочей!');
  if (!/test/i.test(new URL(url).pathname)) throw new Error('TEST_DATABASE_URL должен указывать на базу с "test" в имени');

  const { Client } = require('pg');
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    const dir = path.join(__dirname, '..', 'prisma', 'migrations');
    const folders = fs.readdirSync(dir).filter((f) => fs.statSync(path.join(dir, f)).isDirectory()).sort();
    for (const f of folders) await client.query(fs.readFileSync(path.join(dir, f, 'migration.sql'), 'utf8'));
  } finally {
    await client.end();
  }
};
