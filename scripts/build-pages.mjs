// Сборка статического клиента для GitHub Pages.
// Запуск: PAGES_BASE=/pc-configurator API_URL=https://xxx.onrender.com/api node scripts/build-pages.mjs
import { cpSync, rmSync, readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';

const BASE = (process.env.PAGES_BASE || '').replace(/\/$/, '');
const API_URL = (process.env.API_URL || '').replace(/\/$/, '');
if (!API_URL) { console.error('Не задан API_URL (адрес API на Render, например https://pc-configurator-api.onrender.com/api)'); process.exit(1); }

const src = 'client', out = 'dist';
rmSync(out, { recursive: true, force: true });
cpSync(src, out, { recursive: true });

const walk = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : [p]; });
// Абсолютные пути вида "/css/..", '/pages/..', `/assets/..`, href="/" получают префикс подпапки
const re = /(["'`]|next=)\/((?:css|js|assets|pages)\/|(?=\1))/g;
for (const f of walk(out)) {
  if (f.includes('vendor') || !['.html', '.js'].includes(extname(f))) continue;
  let t = readFileSync(f, 'utf8');
  if (f.endsWith('config.js')) continue;
  t = t.replace(re, (m, q, rest) => `${q}${BASE}/${rest}`);
  writeFileSync(f, t);
}
writeFileSync(join(out, 'js/config.js'), `export const BASE = ${JSON.stringify(BASE)};\nexport const API_BASE = ${JSON.stringify(API_URL)};\n`);
// 404.html — чтобы GitHub Pages не ломал ссылки; .nojekyll — отдавать файлы как есть
writeFileSync(join(out, '.nojekyll'), '');
console.log(`Готово: ${out}/ (BASE="${BASE}", API=${API_URL})`);
