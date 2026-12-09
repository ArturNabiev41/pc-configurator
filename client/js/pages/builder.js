import { api, auth } from '../api.js';
import { mountLayout, $, esc, money, draft, errMsg, toast, spinner, CAT_LABEL, CAT_ORDER, PURPOSES } from '../ui.js';
mountLayout('builder');
async function load() {
  const root = $('#root');
  const ids = draft.ids();
  if (!ids.length) { root.innerHTML = '<div class="empty card">Конфигурация пуста. Откройте <a class="grad-text" href="/pages/catalog.html">каталог</a> и нажмите «Добавить в конфигурацию».</div>'; return; }
  root.innerHTML = spinner();
  try {
    const { data } = await api.post('/configurator/check', { componentIds: ids });
    const list = await Promise.all(ids.map((id) => api.get(`/components/${id}`).then((r) => r.data)));
    const by = Object.fromEntries(list.map((c) => [c.category.slug, c]));
    const c = data.compatibility;
    root.innerHTML = `<div class="grid g2" style="align-items:start"><div class="parts">${CAT_ORDER.map((s) => by[s] ? `<div class="part"><img src="${esc(by[s].imageUrl || '')}" alt=""><div><small>${CAT_LABEL[s]}</small><div class="nm">${esc(by[s].name)}</div></div><div class="pr">${money(by[s].price)} <button class="btn btn-sm btn-danger" data-rm="${s}">✕</button></div></div>` : `<div class="part" style="opacity:.55"><div></div><div><small>${CAT_LABEL[s]}</small><div class="nm">не выбрано${s === 'gpu' ? ' (необязательно при встроенной графике)' : ''}</div></div><a class="btn btn-sm" href="/pages/catalog.html?category=${s}">Выбрать</a></div>`).join('')}</div>
    <div class="card"><h3>Итого: ${money(data.totalPrice)}</h3>${data.performance ? `<p>Оценка: <b style="color:#fff">${data.performance.score}/100</b> условных баллов</p>` : ''}
    ${c.missing.length ? `<p class="chip">Не хватает: ${c.missing.map((m) => m.label).join(', ')}</p>` : ''}
    <ul class="checks">${c.checks.map((k) => `<li><span class="${k.ok ? 'ok' : 'no'}">${k.ok ? '✓' : '✗'}</span> ${esc(k.label)}${k.ok ? '' : `<br><span class="muted">${esc(k.detail)}</span>`}</li>`).join('') || '<li class="muted">Добавьте минимум два комплектующих для проверок</li>'}</ul>
    <hr style="border-color:var(--line)"><form id="save"><div class="field"><label>Название сборки</label><input name="name" required minlength="2" value="Моя сборка"></div>
    <div class="field"><label>Бюджет, ₸</label><input name="budget" type="number" min="1" value="${Math.ceil(data.totalPrice / 10000) * 10000}"></div>
    <div class="field"><label>Назначение</label><select name="purpose">${Object.entries(PURPOSES).map(([k, [t]]) => `<option value="${k}">${t}</option>`).join('')}</select></div>
    <button class="btn btn-primary" ${c.complete && c.compatible ? '' : 'disabled'}>Сохранить сборку</button> <button type="button" class="btn btn-ghost" id="clear">Очистить</button></form></div></div>`;
    root.onclick = (e) => { const s = e.target.dataset.rm; if (s) { draft.remove(s); load(); } };
    $('#clear').onclick = () => { draft.clear(); load(); };
    $('#save').onsubmit = async (e) => {
      e.preventDefault();
      if (!auth.token) { toast('Войдите, чтобы сохранить сборку', 'err'); return (location.href = '/pages/login.html?next=/pages/builder.html'); }
      const f = Object.fromEntries(new FormData(e.target));
      try {
        const r = await api.post('/builds', { name: f.name, budget: Number(f.budget), purpose: f.purpose, componentIds: ids });
        draft.clear(); toast('Сборка сохранена', 'ok'); location.href = `/pages/build.html?id=${r.data.id}`;
      } catch (err) { toast(errMsg(err), 'err'); }
    };
  } catch (e) { root.innerHTML = `<div class="alert">${esc(errMsg(e))}</div><button class="btn" onclick="localStorage.removeItem('pc_draft');location.reload()">Очистить конфигурацию</button>`; }
}
load();
