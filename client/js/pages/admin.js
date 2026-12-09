import { api, qs } from '../api.js';
import { mountLayout, guard, $, $$, esc, money, fmtDate, spinner, errMsg, toast, modal, PURPOSES } from '../ui.js';
mountLayout('admin');
if (!guard('admin')) throw new Error('forbidden');

const TEMPLATES = {
  cpu: { socket: 'AM5', cores: 6, threads: 12, baseFrequency: 3.8, boostFrequency: 5.1, tdp: 65, memoryTypes: ['DDR5'], supportedChipsets: ['B650'], integratedGraphics: true, perfScore: 50 },
  gpu: { memory: 8, memoryType: 'GDDR6', length: 240, tdp: 150, recommendedPsu: 550, perfScore: 40 },
  motherboard: { socket: 'AM5', chipset: 'B650', memoryType: 'DDR5', formFactor: 'ATX', maxMemory: 192, ramSlots: 4, m2Slots: 2, sataPorts: 4 },
  ram: { memoryType: 'DDR5', capacity: 32, frequency: 6000, modules: 2 },
  storage: { storageType: 'SSD', capacity: 1000, interface: 'NVMe M.2', readSpeed: 3500 },
  psu: { wattage: 650, formFactor: 'ATX', certification: '80+ Bronze', modular: false },
  case: { formFactor: 'Mid Tower', supportedMotherboardFormats: ['ATX', 'Micro-ATX'], maxGpuLength: 350, maxCoolerHeight: 160, maxRadiatorSize: 240, supportedPsuFormFactors: ['ATX'] },
  cooler: { type: 'Air', supportedSockets: ['AM4', 'AM5', 'LGA1700'], tdp: 200, height: 150, radiatorSize: 0 },
};
const TABS = [['stats', 'Статистика'], ['components', 'Комплектующие'], ['categories', 'Категории'], ['users', 'Пользователи'], ['builds', 'Сборки']];
let tab = 'stats'; let charts = [];
const panel = $('#panel');
$('#tabs').innerHTML = TABS.map(([k, t]) => `<button data-t="${k}">${t}</button>`).join('');
$('#tabs').onclick = (e) => { if (e.target.dataset.t) show(e.target.dataset.t); };
function show(t) { tab = t; $$('#tabs button').forEach((b) => b.classList.toggle('on', b.dataset.t === t)); charts.forEach((c) => c.destroy()); charts = []; ({ stats, components, categories, users, builds })[t](); }
const fail = (e) => (panel.innerHTML = `<div class="alert">${esc(errMsg(e))}</div>`);
const dark = { ticks: { color: '#94a3b8' }, grid: { color: '#262f40' } };

async function stats() {
  panel.innerHTML = spinner();
  try {
    const { data: d } = await api.get('/admin/stats');
    panel.innerHTML = `<div class="stats" style="margin:0 0 20px">${[['components', 'комплектующих'], ['categories', 'категорий'], ['builds', 'сборок'], ['users', 'пользователей']].map(([k, t]) => `<div class="stat"><b>${d.totals[k]}</b><span class="muted">${t}</span></div>`).join('')}</div>
    <div class="grid g2"><div class="card"><h3>Комплектующие по категориям</h3><div class="chart-box"><canvas id="c1"></canvas></div></div><div class="card"><h3>Сборки по назначению</h3><div class="chart-box"><canvas id="c2"></canvas></div></div></div>
    <div class="grid g2" style="margin-top:20px"><div class="card"><h3>Средние показатели</h3><div class="kv"><span>Средняя цена комплектующего</span><b>${money(d.averageComponentPrice)}</b><span>Средняя стоимость сборки</span><b>${money(d.averageBuildPrice)}</b></div></div>
    <div class="card"><h3>Последние сборки</h3>${d.recentBuilds.map((b) => `<div class="muted" style="font-size:.9rem">${esc(b.name)} — ${money(b.totalPrice)} (${esc(b.user.email)})</div>`).join('') || '<span class="muted">Пока нет</span>'}</div></div>`;
    charts.push(new window.Chart($('#c1'), { type: 'bar', data: { labels: d.componentsByCategory.map((c) => c.name), datasets: [{ data: d.componentsByCategory.map((c) => c.count), backgroundColor: '#7c5cff', borderRadius: 8 }] }, options: { maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ...dark, grid: { display: false } }, y: dark } } }));
    charts.push(new window.Chart($('#c2'), { type: 'doughnut', data: { labels: d.buildsByPurpose.map((p) => p.label), datasets: [{ data: d.buildsByPurpose.map((p) => p.count), backgroundColor: ['#7c5cff', '#2f80ff', '#34d399', '#fbbf24', '#f87171', '#a78bfa'], borderWidth: 0 }] }, options: { maintainAspectRatio: false, plugins: { legend: { position: 'bottom', labels: { color: '#cbd5e1' } } } } }));
  } catch (e) { fail(e); }
}

let cpage = 1; let cq = '';
async function components() {
  panel.innerHTML = spinner();
  try {
    const r = await api.get('/components' + qs({ q: cq, page: cpage, limit: 15, sort: 'newest' }));
    panel.innerHTML = `<div class="sec-head"><input id="cq" placeholder="Поиск" value="${esc(cq)}" style="max-width:280px"><button class="btn btn-primary" id="new">+ Добавить комплектующее</button></div>
    <div class="table-wrap"><table><thead><tr><th>ID</th><th>Название</th><th>Категория</th><th>Цена, ₸</th><th></th></tr></thead><tbody>${r.data.map((c) => `<tr><td>${c.id}</td><td>${esc(c.name)}<br><span class="muted">${esc(c.manufacturer)}</span></td><td>${esc(c.category.name)}</td>
    <td><input type="number" min="1" value="${c.price}" data-price="${c.id}" style="width:120px;padding:6px 8px"></td><td style="white-space:nowrap"><button class="btn btn-sm" data-edit="${c.id}">Изменить</button> <button class="btn btn-sm btn-danger" data-del="${c.id}">Удалить</button></td></tr>`).join('')}</tbody></table></div>
    <div class="pager">${Array.from({ length: r.meta.totalPages }, (_, i) => `<button class="btn btn-sm ${i + 1 === cpage ? 'cur' : ''}" data-pg="${i + 1}">${i + 1}</button>`).join('')}</div>`;
    let t; $('#cq').oninput = (e) => { clearTimeout(t); t = setTimeout(() => { cq = e.target.value; cpage = 1; components(); }, 400); };
    $('#new').onclick = () => form();
    panel.onclick = async (e) => {
      const d = e.target.dataset;
      if (d.pg) { cpage = Number(d.pg); components(); }
      if (d.edit) form((await api.get(`/components/${d.edit}`)).data);
      if (d.del && confirm('Удалить комплектующее?')) { try { await api.del(`/components/${d.del}`); toast('Удалено', 'ok'); components(); } catch (err) { toast(errMsg(err), 'err'); } }
    };
    panel.onchange = async (e) => { const id = e.target.dataset.price; if (!id) return; try { await api.patch(`/components/${id}`, { price: Number(e.target.value) }); toast('Цена обновлена', 'ok'); } catch (err) { toast(errMsg(err), 'err'); components(); } };
  } catch (e) { fail(e); }
}
async function form(c) {
  const cats = (await api.get('/categories')).data;
  const m = modal(`<h2>${c ? 'Редактирование' : 'Новое комплектующее'}</h2><form id="f"><div class="grid g2"><div class="field"><label>Название</label><input name="name" required value="${esc(c?.name)}"></div><div class="field"><label>Производитель</label><input name="manufacturer" required value="${esc(c?.manufacturer)}"></div>
  <div class="field"><label>Категория</label><select name="categoryId">${cats.map((k) => `<option value="${k.id}" data-slug="${k.slug}" ${c?.categoryId === k.id ? 'selected' : ''}>${esc(k.name)}</option>`).join('')}</select></div><div class="field"><label>Цена, ₸</label><input name="price" type="number" min="1" required value="${c?.price ?? ''}"></div></div>
  <div class="field"><label>URL изображения</label><input name="imageUrl" value="${esc(c?.imageUrl)}"></div><div class="field"><label>Описание</label><textarea name="description" style="min-height:60px;font-family:inherit">${esc(c?.description)}</textarea></div>
  <div class="field"><label>Характеристики (JSON, проверяются на сервере по категории)</label><textarea name="specifications" style="min-height:190px">${esc(JSON.stringify(c?.specifications ?? TEMPLATES[cats[0].slug] ?? {}, null, 2))}</textarea></div><div id="ferr"></div>
  <div class="actions"><button class="btn btn-primary">Сохранить</button><button type="button" class="btn" data-close>Отмена</button></div></form>`);
  const f = $('#f', m.el);
  if (!c) f.categoryId.onchange = () => (f.specifications.value = JSON.stringify(TEMPLATES[f.categoryId.selectedOptions[0].dataset.slug] ?? {}, null, 2));
  f.onsubmit = async (e) => {
    e.preventDefault();
    let specs; try { specs = JSON.parse(f.specifications.value); } catch { return ($('#ferr', m.el).innerHTML = '<div class="alert">Характеристики: некорректный JSON</div>'); }
    const body = { name: f.name.value, manufacturer: f.manufacturer.value, categoryId: Number(f.categoryId.value), price: Number(f.price.value), specifications: specs, description: f.description.value || null, imageUrl: f.imageUrl.value || null };
    try { c ? await api.patch(`/components/${c.id}`, body) : await api.post('/components', body); m.close(); toast('Сохранено', 'ok'); components(); } catch (err) { $('#ferr', m.el).innerHTML = `<div class="alert">${esc(errMsg(err))}</div>`; }
  };
}

async function categories() {
  panel.innerHTML = spinner();
  try {
    const { data } = await api.get('/categories');
    panel.innerHTML = `<div class="sec-head"><span></span><button class="btn btn-primary" id="new">+ Категория</button></div><div class="table-wrap"><table><thead><tr><th>ID</th><th>Название</th><th>Slug</th><th>Товаров</th><th></th></tr></thead><tbody>${data.map((c) => `<tr><td>${c.id}</td><td>${esc(c.name)}<br><span class="muted">${esc(c.description)}</span></td><td>${esc(c.slug)}</td><td>${c.componentsCount}</td><td><button class="btn btn-sm" data-edit="${c.id}">Изменить</button> <button class="btn btn-sm btn-danger" data-del="${c.id}">Удалить</button></td></tr>`).join('')}</tbody></table></div>`;
    const cform = (c) => {
      const m = modal(`<h2>${c ? 'Изменить' : 'Новая'} категория</h2><form id="f"><div class="field"><label>Название</label><input name="name" required value="${esc(c?.name)}"></div><div class="field"><label>Slug (латиница)</label><input name="slug" required pattern="[a-z0-9]+(-[a-z0-9]+)*" value="${esc(c?.slug)}"></div><div class="field"><label>Описание</label><input name="description" value="${esc(c?.description)}"></div><div id="ferr"></div><div class="actions"><button class="btn btn-primary">Сохранить</button><button type="button" class="btn" data-close>Отмена</button></div></form>`);
      $('#f', m.el).onsubmit = async (e) => { e.preventDefault(); const v = Object.fromEntries(new FormData(e.target)); v.description = v.description || null; try { c ? await api.patch(`/categories/${c.id}`, v) : await api.post('/categories', v); m.close(); toast('Сохранено', 'ok'); categories(); } catch (err) { $('#ferr', m.el).innerHTML = `<div class="alert">${esc(errMsg(err))}</div>`; } };
    };
    $('#new').onclick = () => cform();
    panel.onclick = async (e) => {
      const d = e.target.dataset;
      if (d.edit) cform(data.find((c) => c.id === Number(d.edit)));
      if (d.del && confirm('Удалить категорию?')) { try { await api.del(`/categories/${d.del}`); toast('Удалено', 'ok'); categories(); } catch (err) { toast(errMsg(err), 'err'); } }
    };
  } catch (e) { fail(e); }
}
async function users() {
  panel.innerHTML = spinner();
  try { const { data } = await api.get('/admin/users?limit=50'); panel.innerHTML = `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Имя</th><th>Email</th><th>Роль</th><th>Сборок</th><th>Регистрация</th></tr></thead><tbody>${data.map((u) => `<tr><td>${u.id}</td><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td><span class="chip ${u.role === 'admin' ? 'acc' : ''}">${u.role}</span></td><td>${u.buildsCount}</td><td>${fmtDate(u.createdAt)}</td></tr>`).join('')}</tbody></table></div>`; } catch (e) { fail(e); }
}
async function builds() {
  panel.innerHTML = spinner();
  try { const { data } = await api.get('/builds?scope=all&limit=50'); panel.innerHTML = data.length ? `<div class="table-wrap"><table><thead><tr><th>ID</th><th>Название</th><th>Владелец</th><th>Назначение</th><th>Стоимость</th><th>Оценка</th><th></th></tr></thead><tbody>${data.map((b) => `<tr><td>${b.id}</td><td>${esc(b.name)}</td><td>${esc(b.user?.email)}</td><td>${esc(PURPOSES[b.purpose]?.[0])}</td><td>${money(b.totalPrice)}</td><td>${b.performanceScore ?? '—'}</td><td><a class="btn btn-sm" href="/pages/build.html?id=${b.id}">Открыть</a></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Сборок пока нет</div>'; } catch (e) { fail(e); }
}
show('stats');
