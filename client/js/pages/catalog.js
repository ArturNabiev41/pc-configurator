import { api, qs } from '../api.js';
import { mountLayout, $, componentCard, spinner, empty, errMsg, toast } from '../ui.js';
mountLayout('catalog');
const F = ['q', 'category', 'manufacturer', 'minPrice', 'maxPrice', 'sort'];
const url = new URLSearchParams(location.search);
let page = Number(url.get('page')) || 1;
const read = () => Object.fromEntries(F.map((k) => [k, $('#' + k).value]));
async function load() {
  $('#list').innerHTML = spinner();
  const f = read();
  history.replaceState(null, '', qs({ ...f, page: page > 1 ? page : '' }) || location.pathname);
  try {
    const r = await api.get('/components' + qs({ ...f, page, limit: 12 }));
    $('#list').innerHTML = r.data.length ? r.data.map(componentCard).join('') : empty('Ничего не найдено. Измените фильтры.');
    $('#total').textContent = `Найдено: ${r.meta.total}`;
    const { totalPages: tp } = r.meta;
    $('#pager').innerHTML = tp > 1 ? Array.from({ length: tp }, (_, i) => `<button class="btn btn-sm ${i + 1 === page ? 'cur' : ''}" data-p="${i + 1}">${i + 1}</button>`).join('') : '';
  } catch (e) { $('#list').innerHTML = `<div class="alert">${errMsg(e)}</div>`; }
}
async function loadManufacturers() {
  const cur = $('#manufacturer').value;
  const { data } = await api.get('/components/manufacturers' + qs({ category: $('#category').value }));
  $('#manufacturer').innerHTML = '<option value="">Все</option>' + data.map((m) => `<option>${m}</option>`).join('');
  if (data.includes(cur)) $('#manufacturer').value = cur;
}
(async () => {
  const cats = await api.get('/categories');
  $('#category').innerHTML = '<option value="">Все</option>' + cats.data.map((c) => `<option value="${c.slug}">${c.name} (${c.componentsCount})</option>`).join('');
  F.forEach((k) => { if (url.get(k)) $('#' + k).value = url.get(k); });
  await loadManufacturers(); if (url.get('manufacturer')) $('#manufacturer').value = url.get('manufacturer');
  F.forEach((k) => $('#' + k).addEventListener(k === 'q' || k.includes('Price') ? 'input' : 'change', debounce(async () => { page = 1; if (k === 'category') await loadManufacturers(); load(); })));
  $('#reset').onclick = () => { F.forEach((k) => ($('#' + k).value = k === 'sort' ? 'name_asc' : '')); page = 1; loadManufacturers().then(load); };
  $('#pager').onclick = (e) => { const p = e.target.dataset.p; if (p) { page = Number(p); load(); scrollTo({ top: 0, behavior: 'smooth' }); } };
  load();
})().catch((e) => toast(errMsg(e), 'err'));
function debounce(fn, ms = 350) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
