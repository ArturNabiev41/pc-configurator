import { api } from '../api.js';
import { mountLayout, guard, $, $$, esc, money, fmtDate, spinner, errMsg, toast, PURPOSES } from '../ui.js';
mountLayout('account');
if (guard()) init();
async function init() {
  try {
    const { user } = await api.get('/auth/me');
    $('#profile').innerHTML = `<div class="kv" style="max-width:520px"><span>Имя</span><b>${esc(user.name)}</b><span>Email</span><span>${esc(user.email)}</span><span>Роль</span><span class="chip acc" style="width:fit-content">${esc(user.role)}</span><span>Регистрация</span><span>${fmtDate(user.createdAt)}</span><span>Сохранено сборок</span><b>${user.buildsCount}</b></div>`;
  } catch { return (location.href = '/pages/login.html'); }
  load();
}
const sel = new Set();
async function load() {
  $('#list').innerHTML = spinner();
  try {
    const { data } = await api.get('/builds?limit=50');
    if (!data.length) { $('#list').innerHTML = '<div class="empty card" style="grid-column:1/-1">Пока нет сохранённых сборок. <a class="grad-text" href="/pages/configurator.html">Подобрать ПК</a></div>'; return; }
    $('#list').innerHTML = data.map((b) => `<div class="card tier"><label style="display:flex;gap:8px;align-items:center;margin:0;cursor:pointer"><input type="checkbox" style="width:auto" data-sel="${b.id}" ${sel.has(b.id) ? 'checked' : ''}> Выбрать для сравнения</label>
    <h3>${esc(b.name)}</h3><div class="specs-mini"><span class="chip acc">${esc(PURPOSES[b.purpose]?.[0] || b.purpose)}</span><span class="chip">${fmtDate(b.createdAt)}</span></div>
    <div class="kv"><span>Бюджет</span><span>${money(b.budget)}</span><span>Стоимость</span><b>${money(b.totalPrice)}</b><span>Оценка</span><span>${b.performanceScore ?? '—'} / 100</span></div>
    <div class="muted" style="font-size:.85rem">${b.items.filter((i) => ['cpu', 'gpu'].includes(i.component.category.slug)).map((i) => esc(i.component.name)).join(' · ')}</div>
    <div class="actions"><a class="btn btn-sm" href="/pages/build.html?id=${b.id}">Открыть</a><button class="btn btn-sm btn-danger" data-del="${b.id}">Удалить</button></div></div>`).join('');
  } catch (e) { $('#list').innerHTML = `<div class="alert">${esc(errMsg(e))}</div>`; }
}
$('#list').addEventListener('change', (e) => {
  const id = Number(e.target.dataset.sel); if (!id) return;
  e.target.checked ? sel.add(id) : sel.delete(id);
  if (sel.size > 3) { sel.delete(id); e.target.checked = false; toast('Можно сравнить не более 3 сборок', 'err'); }
  $('#cmp').disabled = sel.size < 2;
});
$('#list').addEventListener('click', async (e) => {
  const id = e.target.dataset.del; if (!id || !confirm('Удалить сборку?')) return;
  try { await api.del(`/builds/${id}`); sel.delete(Number(id)); toast('Сборка удалена', 'ok'); load(); } catch (err) { toast(errMsg(err), 'err'); }
});
$('#cmp').onclick = () => (location.href = `/pages/compare.html?ids=${[...sel].join(',')}`);
