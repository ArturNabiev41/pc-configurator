// Генерирует иллюстрации товаров: значок категории + название бренда. Это не фотографии товаров.
// Запуск: node scripts/gen-product-images.mjs (из папки server)
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { rawComponents, slugify } from '../prisma/seed-data.js';

const img = path.resolve('..', 'client', 'assets', 'img');
const out = path.join(img, 'products');
mkdirSync(out, { recursive: true });
const PALETTE = ['#4f46e5', '#2563eb', '#0891b2', '#059669', '#d97706', '#dc2626', '#7c3aed', '#db2777'];
const hash = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const seen = new Set();
for (const c of rawComponents) {
  const file = `${c.slug}-${slugify(c.brand ?? c.manufacturer)}.svg`;
  if (seen.has(file)) continue;
  seen.add(file);
  const base = readFileSync(path.join(img, `${c.slug}.svg`), 'utf8');
  const inner = base.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '');
  const label = c.brand ?? c.manufacturer;
  const color = PALETTE[hash(label) % PALETTE.length];
  const brand = label.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const size = brand.length > 12 ? 17 : 22;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240">${inner}<rect x="0" y="26" width="240" height="38" fill="#0B0D12" opacity=".88"/><rect x="0" y="26" width="6" height="38" fill="${color}"/><text x="120" y="52" text-anchor="middle" font-family="Arial,Helvetica,sans-serif" font-weight="700" font-size="${size}" fill="#f1f5f9">${brand}</text></svg>`;
  writeFileSync(path.join(out, file), svg);
}
console.log(`Создано иллюстраций: ${seen.size}`);
