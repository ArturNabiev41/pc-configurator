// Экспорт каталога в SQL (для ручной заливки через pgAdmin): node scripts/export-sql.mjs
// Создаёт prisma/sql/01_schema.sql (структура) и 02_catalog.sql (категории и комплектующие).
import { copyFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { categories, components } from '../prisma/seed-data.js';

const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
mkdirSync('prisma/sql', { recursive: true });
copyFileSync('prisma/migrations/20260101000000_init/migration.sql', 'prisma/sql/01_schema.sql');

let sql = '-- Каталог: категории и комплектующие (реальные цены alfa.kz на 15.11.2026). Повторный запуск безопасен.\nBEGIN;\n';
for (const c of categories) {
  sql += `INSERT INTO "Category" ("name","slug","description") VALUES (${q(c.name)},${q(c.slug)},${q(c.description)}) ON CONFLICT ("slug") DO UPDATE SET "name"=EXCLUDED."name","description"=EXCLUDED."description";\n`;
}
for (const c of components) {
  sql += `INSERT INTO "Component" ("name","manufacturer","categoryId","price","specifications","description","imageUrl","updatedAt") VALUES (${q(c.name)},${q(c.manufacturer)},(SELECT "id" FROM "Category" WHERE "slug"=${q(c.slug)}),${c.price},${q(JSON.stringify(c.specifications))}::jsonb,${q(c.description)},${q(c.imageUrl)},CURRENT_TIMESTAMP) ON CONFLICT ("categoryId","name") DO UPDATE SET "manufacturer"=EXCLUDED."manufacturer","price"=EXCLUDED."price","specifications"=EXCLUDED."specifications","description"=EXCLUDED."description","imageUrl"=EXCLUDED."imageUrl","updatedAt"=CURRENT_TIMESTAMP;\n`;
}
sql += 'COMMIT;\n';
writeFileSync('prisma/sql/02_catalog.sql', sql);
console.log(`SQL: категорий ${categories.length}, комплектующих ${components.length}`);
