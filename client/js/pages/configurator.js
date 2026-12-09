import { api, auth } from '../api.js';
import { mountLayout, $, $$, esc, money, PURPOSES, errMsg, toast, modal, spinner } from '../ui.js';
import { renderComparison, fromRecommendation } from '../compare-view.js';
mountLayout('configurator');

const STEPS = ['Бюджет', 'Назначение', 'Предпочтения', 'Результат'];
const q = new URLSearchParams(location.search);
const st = { step: 0, budget: Number(q.get('budget')) || 400000, purposes: [PURPOSES[q.get('purpose')] ? q.get('purpose') : 'gaming'], custom: '', cpuManufacturer: '', gpuManufacturer: '', ramCapacity: '', storageCapacity: '', notes: '' };
let last = null;

const stepsBar = () => ($('#steps').innerHTML = STEPS.map((s, i) => `<div class="step ${i === st.step ? 'active' : i < st.step ? 'done' : ''}">${i + 1}. ${s}</div>`).join(''));
const choice = (name, vals, labels) => `<div class="quick" data-group="${name}">${vals.map((v, i) => `<div class="opt ${String(st[name]) === String(v) ? 'sel' : ''}" data-v="${v}">${labels[i]}</div>`).join('')}</div>`;

function render() {
  stepsBar();
  const w = $('#wiz');
  if (st.step === 0) {
    w.innerHTML = `<div class="card"><h2>Ваш бюджет в тенге</h2><div class="quick" id="quick">${[200000, 300000, 400000, 500000, 700000, 1000000].map((b) => `<div class="opt ${st.budget === b ? 'sel' : ''}" data-b="${b}">${money(b)}</div>`).join('')}</div>
    <div class="field" style="max-width:320px"><label>Или введите свою сумму, ₸</label><input id="budget" type="number" min="1" step="1000" value="${st.budget}"></div><div class="err" id="berr" style="color:var(--bad)"></div>
    <div class="wiz-nav"><span></span><button class="btn btn-primary" id="next">Далее</button></div></div>`;
    $('#quick').onclick = (e) => { const b = e.target.dataset.b; if (b) { st.budget = Number(b); render(); } };
    $('#budget').oninput = (e) => { st.budget = Number(e.target.value); $$('#quick .opt').forEach((o) => o.classList.toggle('sel', Number(o.dataset.b) === st.budget)); };
    $('#next').onclick = () => { if (!(st.budget > 0)) return ($('#berr').textContent = 'Укажите бюджет больше 0'); st.step = 1; render(); };
  } else if (st.step === 1) {
    w.innerHTML = `<div class="card"><h2>Для чего компьютер?</h2><p>Можно выбрать до 3 назначений сразу — требования и оценка объединятся.</p><div class="purposes" id="pp">${Object.entries(PURPOSES).map(([k, [t, d]]) => `<div class="opt ${st.purposes.includes(k) ? 'sel' : ''}" data-k="${k}">${t}<small>${d}</small></div>`).join('')}</div>
    <div class="field" style="margin-top:18px"><label>Своё назначение (необязательно)</label><input id="custom" maxlength="120" placeholder="Например: стриминг, 3D-моделирование…" value="${esc(st.custom)}"><small class="muted">Текст сохранится в описании сборки. На выбор комплектующих влияют только отмеченные варианты выше; если не отмечено ничего, подбор будет универсальным.</small></div><div class="err" id="perr" style="color:var(--bad)"></div>
    <div class="wiz-nav"><button class="btn" id="back">Назад</button><button class="btn btn-primary" id="next">Далее</button></div></div>`;
    $('#pp').onclick = (e) => {
      const o = e.target.closest('.opt'); if (!o) return;
      const k = o.dataset.k; const i = st.purposes.indexOf(k);
      if (i >= 0) st.purposes.splice(i, 1);
      else if (st.purposes.length >= 3) return toast('Можно выбрать не более 3 назначений', 'err');
      else st.purposes.push(k);
      o.classList.toggle('sel', st.purposes.includes(k));
    };
    $('#custom').oninput = (e) => (st.custom = e.target.value);
    $('#back').onclick = () => { st.step = 0; render(); };
    $('#next').onclick = () => { if (!st.purposes.length && !st.custom.trim()) return ($('#perr').textContent = 'Выберите назначение или впишите своё'); st.step = 2; render(); };
  } else if (st.step === 2) {
    w.innerHTML = `<div class="card"><h2>Предпочтения <span class="muted" style="font-size:1rem;font-weight:400">— необязательно</span></h2>
    <label>Процессор</label>${choice('cpuManufacturer', ['', 'AMD', 'Intel'], ['Любой', 'AMD', 'Intel'])}
    <label>Видеокарта</label>${choice('gpuManufacturer', ['', 'NVIDIA', 'AMD'], ['Любая', 'NVIDIA', 'AMD'])}
    <label>Объём оперативной памяти</label>${choice('ramCapacity', ['', 16, 32, 64], ['Любой', '16 GB', '32 GB', '64 GB'])}
    <label>Объём SSD</label>${choice('storageCapacity', ['', 500, 1000, 2000], ['Любой', '500 GB', '1 TB', '2 TB'])}
    <div class="field"><label>Дополнительные пожелания (для себя, на подбор не влияют)</label><textarea id="notes" style="min-height:70px;font-family:inherit" placeholder="Например: тихая сборка">${esc(st.notes)}</textarea></div>
    <div class="wiz-nav"><button class="btn" id="back">Назад</button><button class="btn btn-primary btn-lg" id="go">Подобрать сборки</button></div></div>`;
    $$('[data-group]').forEach((g) => (g.onclick = (e) => { const o = e.target.closest('.opt'); if (!o) return; st[g.dataset.group] = o.dataset.v; $$('.opt', g).forEach((x) => x.classList.toggle('sel', x === o)); }));
    $('#notes').oninput = (e) => (st.notes = e.target.value);
    $('#back').onclick = () => { st.step = 1; render(); }; $('#go').onclick = run;
  } else {
    w.innerHTML = '';
  }
}

async function run() {
  st.step = 3; stepsBar(); $('#wiz').innerHTML = '';
  const res = $('#results'); res.innerHTML = spinner();
  const body = { budget: st.budget, purposes: st.purposes.length ? st.purposes : ['universal'] };
  if (st.cpuManufacturer) body.cpuManufacturer = st.cpuManufacturer;
  if (st.gpuManufacturer) body.gpuManufacturer = st.gpuManufacturer;
  if (st.ramCapacity) body.ramCapacity = Number(st.ramCapacity);
  if (st.storageCapacity) body.storageCapacity = Number(st.storageCapacity);
  try {
    last = await api.post('/configurator/recommend', body);
    showResults();
  } catch (e) {
    const min = e.details?.minimumBudget;
    res.innerHTML = `<div class="alert"><b>${esc(e.message)}</b>${min ? `<br>Минимальный бюджет: ${money(min)}` : ''}</div><div class="actions">${min ? `<button class="btn btn-primary" id="useMin">Подобрать за ${money(min)}</button>` : ''}<button class="btn" id="again">Изменить параметры</button></div>`;
    $('#again').onclick = reset; $('#useMin')?.addEventListener('click', () => { st.budget = min; run(); });
  }
}
function reset() { st.step = 0; $('#results').innerHTML = ''; render(); scrollTo({ top: 0, behavior: 'smooth' }); }

const TIER_TAG = { economy: 'Экономия', balanced: 'Лучший баланс', max: 'Максимум' };
function showResults() {
  const { builds, meta } = last;
  $('#results').innerHTML = `<div class="sec-head"><div><h2 style="margin:0">Результаты подбора</h2><span class="muted">Бюджет ${money(meta.budget)} · ${esc(meta.purposeLabel)}${st.custom.trim() ? ` · своё: ${esc(st.custom.trim())}` : ''} · проверено сочетаний: ${meta.combinationsEvaluated}</span></div><div class="actions"><button class="btn" id="cmpAll">Сравнить все</button><button class="btn" id="again">Повторить подбор</button></div></div>
  ${meta.note ? `<div class="alert">${esc(meta.note)}</div>` : ''}
  <div class="grid g3" style="align-items:start">${builds.map((b, i) => tierCard(b, i)).join('')}</div><p class="muted" style="margin-top:16px;font-size:.85rem">${esc(meta.disclaimer)}</p>`;
  $('#again').onclick = reset; $('#cmpAll').onclick = () => compare(builds);
  $('#results').onclick = onClick;
}
function tierCard(b, i) {
  const bd = b.performance.breakdown;
  return `<div class="card tier ${b.tier === 'balanced' ? 'best' : ''}" data-i="${i}"><span class="tag">${TIER_TAG[b.tier]}</span><h3 style="margin-top:6px">${esc(b.title)}</h3>
  <div class="score"><div class="num grad-text">${b.performance.score}</div><div style="flex:1"><div class="muted" style="font-size:.8rem">условных баллов из 100</div><div class="bar"><i style="width:${b.performance.score}%"></i></div></div></div>
  <div class="parts">${b.items.map((it) => `<div class="part"><img src="${esc(it.component.imageUrl || '')}" alt=""><div><small>${esc(it.category.label)}</small><div class="nm">${esc(it.component.name)}</div></div><div class="pr">${money(it.price)}</div></div>`).join('')}</div>
  <div class="kv"><span>Итого</span><b>${money(b.totalPrice)}</b><span>Остаток бюджета</span><span>${money(b.remainingBudget)}</span><span>Использовано</span><span>${b.budgetUsagePercent}%</span><span>Баллов / 100 000 ₸</span><span>${b.performance.valuePer100k}</span></div>
  <div class="bar"><i style="width:${Math.min(100, b.budgetUsagePercent)}%"></i></div>
  <div class="specs-mini">${['cpu', 'gpu', 'ram', 'storage'].map((k) => `<span class="chip">${{ cpu: 'CPU', gpu: 'GPU', ram: 'ОЗУ', storage: 'SSD' }[k]} ${bd[k]}</span>`).join('')}<span class="chip ok">Совместимость ✓</span></div>
  <div class="actions"><button class="btn btn-sm" data-act="details">Подробнее о сборке</button><button class="btn btn-sm btn-primary" data-act="save">Сохранить сборку</button></div></div>`;
}
function onClick(e) {
  const btn = e.target.closest('[data-act]'); if (!btn) return;
  const b = last.builds[Number(btn.closest('[data-i]').dataset.i)];
  if (btn.dataset.act === 'details') details(b);
  if (btn.dataset.act === 'save') save(b, btn);
}
function details(b) {
  const m = modal(`<h2>${esc(b.title)}</h2><h3>Обоснование выбора</h3><ul class="reason">${b.reasoning.map((r) => `<li>${esc(r)}</li>`).join('')}</ul>
  <h3 style="margin-top:18px">Проверки совместимости</h3><ul class="checks">${b.compatibility.checks.map((c) => `<li><span class="${c.ok ? 'ok' : 'no'}">${c.ok ? '✓' : '✗'}</span> ${esc(c.label)}</li>`).join('')}</ul>
  <div class="actions" style="margin-top:16px"><button class="btn" data-close>Закрыть</button></div>`);
  return m;
}
async function save(b, btn) {
  if (!auth.token) { toast('Для сохранения войдите в аккаунт', 'err'); setTimeout(() => (location.href = `/pages/login.html?next=${encodeURIComponent('/pages/configurator.html')}`), 900); return; }
  btn.disabled = true;
  try {
    const { data } = await api.post('/builds', { name: `${b.title} · ${money(last.meta.budget)}`, budget: last.meta.budget, purpose: last.meta.purpose, description: [last.meta.purposes.length > 1 ? `Назначения: ${last.meta.purposeLabel}` : '', st.custom.trim() ? `Своё назначение: ${st.custom.trim()}` : '', st.notes].filter(Boolean).join('. ') || null, componentIds: b.items.map((i) => i.component.id) });
    toast('Сборка сохранена в личном кабинете', 'ok'); btn.textContent = 'Сохранено ✓';
    btn.closest('.actions').insertAdjacentHTML('beforeend', `<a class="btn btn-sm" href="/pages/build.html?id=${data.id}">Открыть</a>`);
  } catch (e) { toast(errMsg(e), 'err'); btn.disabled = false; }
}
function compare(builds) {
  const m = modal(`<h2>Сравнение вариантов</h2><div id="cmpRoot"></div><div class="actions" style="margin-top:16px"><button class="btn" data-close>Закрыть</button></div>`);
  m.el.style.width = 'min(1000px,100%)';
  renderComparison($('#cmpRoot', m.el), builds.map(fromRecommendation));
}
render();
if (q.get('budget')) { st.step = 2; render(); }
