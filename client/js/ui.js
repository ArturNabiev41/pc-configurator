import { api, auth } from './api.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const money = (n) => `${Math.round(Number(n)).toLocaleString('ru-RU')} ₸`;
export const fmtDate = (d) => new Date(d).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });

export const PURPOSES = {
  gaming: ['Игры', 'Максимум FPS в играх'],
  office: ['Работа и офис', 'Документы, браузер, учёба'],
  programming: ['Программирование', 'IDE, Docker, виртуальные машины'],
  video_editing: ['Видеомонтаж', 'Рендер и обработка видео'],
  design: ['Графический дизайн', 'Photoshop, 3D, иллюстрация'],
  universal: ['Универсальное использование', 'Баланс для любых задач'],
};
export const CAT_LABEL = { cpu: 'Процессор', gpu: 'Видеокарта', motherboard: 'Материнская плата', ram: 'Оперативная память', storage: 'Накопитель', psu: 'Блок питания', case: 'Корпус', cooler: 'Охлаждение' };
export const CAT_ORDER = ['cpu', 'gpu', 'motherboard', 'ram', 'storage', 'psu', 'case', 'cooler'];

const SPEC = {
  socket: ['Сокет'], cores: ['Ядра'], threads: ['Потоки'], baseFrequency: ['Базовая частота', ' ГГц'], boostFrequency: ['Макс. частота', ' ГГц'], tdp: ['TDP', ' Вт'],
  memoryTypes: ['Типы памяти'], supportedChipsets: ['Чипсеты'], integratedGraphics: ['Встроенная графика'], perfScore: ['Условный балл'],
  memory: ['Видеопамять', ' ГБ'], memoryType: ['Тип памяти'], length: ['Длина', ' мм'], recommendedPsu: ['Рекоменд. БП', ' Вт'],
  chipset: ['Чипсет'], formFactor: ['Форм-фактор'], maxMemory: ['Макс. память', ' ГБ'], ramSlots: ['Слоты ОЗУ'], m2Slots: ['Слоты M.2'], sataPorts: ['Порты SATA'],
  capacity: ['Объём', ' ГБ'], frequency: ['Частота', ' МГц'], modules: ['Модулей'], storageType: ['Тип'], interface: ['Интерфейс'], readSpeed: ['Чтение', ' МБ/с'],
  wattage: ['Мощность', ' Вт'], certification: ['Сертификат'], modular: ['Модульный'], supportedMotherboardFormats: ['Платы'], maxGpuLength: ['Макс. длина GPU', ' мм'],
  maxCoolerHeight: ['Макс. высота кулера', ' мм'], maxRadiatorSize: ['Макс. радиатор', ' мм'], supportedPsuFormFactors: ['Формат БП'], type: ['Тип'], supportedSockets: ['Сокеты'], height: ['Высота', ' мм'], radiatorSize: ['Радиатор', ' мм'],
};
export function specValue(k, v) {
  const unit = SPEC[k]?.[1] ?? '';
  if (typeof v === 'boolean') return v ? 'Да' : 'Нет';
  if (Array.isArray(v)) return v.join(', ');
  if ((k === 'height' || k === 'radiatorSize' || k === 'maxRadiatorSize') && !v) return '—';
  return `${v}${unit}`;
}
export const specLabel = (k) => SPEC[k]?.[0] ?? k;
const KEY_SPECS = { cpu: ['socket', 'cores', 'boostFrequency'], gpu: ['memory', 'length', 'tdp'], motherboard: ['socket', 'chipset', 'formFactor'], ram: ['capacity', 'memoryType', 'frequency'], storage: ['capacity', 'interface', 'storageType'], psu: ['wattage', 'certification', 'formFactor'], case: ['formFactor', 'maxGpuLength'], cooler: ['type', 'tdp'] };
export const specsList = (spec) => `<div class="kv">${Object.entries(spec || {}).map(([k, v]) => `<span>${esc(specLabel(k))}</span><span>${esc(specValue(k, v))}</span>`).join('')}</div>`;

export function componentCard(c) {
  const keys = KEY_SPECS[c.category?.slug] || [];
  return `<article class="pcard"><a class="img" href="/pages/component.html?id=${c.id}"><img loading="lazy" src="${esc(c.imageUrl || `/assets/img/${c.category?.slug}.svg`)}" alt="${esc(c.name)}"></a>
  <div class="body"><span class="chip">${esc(c.category?.name || '')}</span><a class="name" href="/pages/component.html?id=${c.id}">${esc(c.name)}</a>
  <div class="muted" style="font-size:.85rem">${esc(c.manufacturer)}</div>
  <div class="specs-mini">${keys.filter((k) => c.specifications?.[k] !== undefined).map((k) => `<span class="chip">${esc(specValue(k, c.specifications[k]))}</span>`).join('')}</div>
  <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:center;gap:8px"><span class="price">${money(c.price)}</span><a class="btn btn-sm" href="/pages/component.html?id=${c.id}">Подробнее</a></div></div></article>`;
}

export const spinner = () => '<div class="spinner" role="status" aria-label="Загрузка"></div>';
export const empty = (t) => `<div class="empty">${esc(t)}</div>`;

export function toast(msg, type = 'info') {
  let box = $('.toasts');
  if (!box) { box = document.createElement('div'); box.className = 'toasts'; document.body.append(box); }
  const t = document.createElement('div');
  t.className = `toast ${type}`; t.textContent = msg; box.append(t);
  setTimeout(() => t.remove(), 4200);
}

export function errMsg(e) {
  if (e?.details && Array.isArray(e.details) && e.details[0]?.field) return `${e.message}: ${e.details.map((d) => `${d.field} — ${d.message}`).join('; ')}`;
  if (e?.details?.errors) return `${e.message}: ${e.details.errors.join('; ')}`;
  if (e?.details?.missing) return `${e.message}: ${e.details.missing.map((m) => m.label).join(', ')}`;
  return e?.message || 'Ошибка';
}

export function modal(html) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal">${html}</div>`;
  bg.addEventListener('mousedown', (e) => { if (e.target === bg) bg.remove(); });
  document.body.append(bg);
  const close = () => bg.remove();
  $$('[data-close]', bg).forEach((b) => b.addEventListener('click', close));
  return { el: bg.firstElementChild, close };
}

// ---- Черновик «Моя конфигурация» (выбор комплектующих до сохранения; сами сборки хранятся в PostgreSQL) ----
export const draft = {
  get() { try { return JSON.parse(localStorage.getItem('pc_draft') || '{}'); } catch { return {}; } },
  set(slug, id) { const d = this.get(); d[slug] = id; localStorage.setItem('pc_draft', JSON.stringify(d)); },
  remove(slug) { const d = this.get(); delete d[slug]; localStorage.setItem('pc_draft', JSON.stringify(d)); },
  clear() { localStorage.removeItem('pc_draft'); },
  ids() { return Object.values(this.get()); },
};

const ico = (d) => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const icons = {
  check: ico('<path d="M20 6 9 17l-5-5"/>'), cpu: ico('<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>'),
  coin: ico('<circle cx="12" cy="12" r="9"/><path d="M14.5 9a2.5 2.5 0 0 0-5 0c0 3 5 2 5 5a2.5 2.5 0 0 1-5 0"/>'), chart: ico('<path d="M3 3v18h18M7 14l4-4 3 3 5-6"/>'),
};

export function mountLayout(active) {
  const u = auth.user;
  const n = draft.ids().length;
  const links = [['catalog', '/pages/catalog.html', 'Каталог'], ['configurator', '/pages/configurator.html', 'Подбор ПК'], ['builder', '/pages/builder.html', `Моя сборка${n ? `<span class="badge-count">${n}</span>` : ''}`]];
  if (u) links.push(['account', '/pages/account.html', 'Кабинет']);
  if (u?.role === 'admin') links.push(['admin', '/pages/admin.html', 'Админ-панель']);
  const header = document.createElement('header');
  header.className = 'header';
  header.innerHTML = `<div class="container"><a class="logo" href="/"><img src="/assets/img/favicon.svg" alt=""><span>PC CONFIGURATOR</span></a>
  <nav class="nav" id="nav">${links.map(([k, h, t]) => `<a href="${h}" class="${k === active ? 'active' : ''}">${t}</a>`).join('')}</nav>
  <div class="header-actions">${u ? `<span class="muted hide-sm" style="font-size:.9rem">${esc(u.name)}</span><button class="btn btn-sm" id="logout">Выйти</button>` : `<a class="btn btn-sm btn-ghost" href="/pages/login.html">Войти</a><a class="btn btn-sm btn-primary" href="/pages/register.html">Регистрация</a>`}</div>
  <button class="burger" id="burger" aria-label="Меню"><svg width="26" height="26" viewBox="0 0 24 24" stroke="#fff" stroke-width="2" fill="none"><path d="M3 6h18M3 12h18M3 18h18"/></svg></button></div>`;
  document.body.prepend(header);
  $('#burger').onclick = () => $('#nav').classList.toggle('open');
  $('#logout')?.addEventListener('click', () => { auth.clear(); toast('Вы вышли из аккаунта', 'ok'); setTimeout(() => (location.href = '/'), 400); });
  const f = document.createElement('footer');
  f.className = 'footer';
  f.innerHTML = '<div class="container"><div><b>PC CONFIGURATOR</b> — курсовой проект ПМ4. Цены: alfa.kz, снимок на 15.11.2026.</div><div>Node.js · Express · Prisma · PostgreSQL</div></div>';
  document.body.append(f);
  // обновляем профиль в фоне (роль могла измениться)
  if (auth.token) api.get('/auth/me').then((r) => { localStorage.setItem('pc_user', JSON.stringify(r.user)); }).catch(() => {});
}

/** Защита приватных страниц: перенаправляет гостя на вход */
export function guard(role) {
  const u = auth.user;
  if (!auth.token || !u) { location.replace(`/pages/login.html?next=${encodeURIComponent(location.pathname + location.search)}`); return false; }
  if (role && u.role !== role) { document.body.innerHTML = '<div class="container empty"><h2>403 — недостаточно прав</h2><a class="btn" href="/">На главную</a></div>'; return false; }
  return true;
}
export const param = (k) => new URLSearchParams(location.search).get(k);
