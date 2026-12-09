import { api } from '../api.js';
import { mountLayout, guard, $, param, esc, money, fmtDate, spinner, errMsg, toast, modal } from '../ui.js';
mountLayout('account');
const id = Number(param('id'));
async function load() {
  $('#root').innerHTML = spinner();
  try {
    const { data: b } = await api.get(`/builds/${id}`);
    const a = b.analysis;
    $('#root').innerHTML = `<a class="muted" href="/pages/account.html">← Личный кабинет</a><div class="sec-head" style="margin-top:12px"><div><h1 style="margin:0">${esc(b.name)}</h1><span class="muted">${esc(b.purposeLabel)} · ${fmtDate(b.createdAt)}${b.user ? ` · ${esc(b.user.email)}` : ''}</span></div><div class="actions"><button class="btn" id="edit">Изменить</button><button class="btn btn-danger" id="del">Удалить</button></div></div>
    <div class="grid g2" style="align-items:start"><div class="parts">${b.items.map((i) => `<div class="part"><img src="${esc(i.component.imageUrl || '')}" alt=""><div><small>${esc(i.component.category.name)}</small><a class="nm" href="/pages/component.html?id=${i.component.id}">${esc(i.component.name)}</a></div><div class="pr">${money(i.priceAtCreation)}</div></div>`).join('')}</div>
    <div class="card"><div class="kv"><span>Бюджет</span><span>${money(b.budget)}</span><span>Стоимость</span><b>${money(b.totalPrice)}</b><span>Остаток</span><span>${money(b.budget - b.totalPrice)}</span><span>Оценка</span><b>${b.performanceScore ?? '—'} / 100</b>${a.performance ? `<span>Баллов / 100 000 ₸</span><span>${a.performance.valuePer100k}</span>` : ''}</div>
    ${b.description ? `<p style="margin-top:14px">${esc(b.description)}</p>` : ''}<h3 style="margin-top:18px">Совместимость</h3><ul class="checks">${a.compatibility.checks.map((c) => `<li><span class="${c.ok ? 'ok' : 'no'}">${c.ok ? '✓' : '✗'}</span> ${esc(c.label)}</li>`).join('')}</ul>
    ${a.performance ? `<h3>Вклад компонентов (баллы)</h3>${Object.entries(a.performance.breakdown).map(([k, v]) => `<div style="margin-bottom:8px"><small class="muted">${{ cpu: 'Процессор', gpu: 'Видеокарта', ram: 'ОЗУ', storage: 'Накопитель' }[k]} — ${v}</small><div class="bar"><i style="width:${v}%"></i></div></div>`).join('')}` : ''}</div></div>`;
    $('#del').onclick = async () => { if (!confirm('Удалить сборку?')) return; try { await api.del(`/builds/${id}`); toast('Сборка удалена', 'ok'); location.href = '/pages/account.html'; } catch (e) { toast(errMsg(e), 'err'); } };
    $('#edit').onclick = () => {
      const m = modal(`<h2>Изменить сборку</h2><form id="f"><div class="field"><label>Название</label><input name="name" required minlength="2" value="${esc(b.name)}"></div><div class="field"><label>Описание</label><textarea name="description" style="font-family:inherit">${esc(b.description || '')}</textarea></div><div class="actions"><button class="btn btn-primary">Сохранить</button><button type="button" class="btn" data-close>Отмена</button></div></form>`);
      $('#f', m.el).onsubmit = async (e) => { e.preventDefault(); const f = Object.fromEntries(new FormData(e.target)); try { await api.patch(`/builds/${id}`, { name: f.name, description: f.description || null }); m.close(); toast('Сохранено', 'ok'); load(); } catch (err) { toast(errMsg(err), 'err'); } };
    };
  } catch (e) { $('#root').innerHTML = `<div class="alert">${esc(errMsg(e))}</div><a class="btn" href="/pages/account.html">Назад</a>`; }
}
if (guard()) load();
