import { $, esc, money, CAT_LABEL, CAT_ORDER } from './ui.js';

// Приводит сборку из рекомендации к тому же виду, что возвращает POST /builds/compare
export const fromRecommendation = (b) => ({
  name: b.title, totalPrice: b.totalPrice, performanceScore: b.performance.score, valuePer100k: b.performance.valuePer100k,
  items: Object.fromEntries(b.items.map((i) => [i.category.slug, { id: i.component.id, name: i.component.name, price: i.price }])),
});

let chart;
export function renderComparison(root, builds) {
  const best = (key, dir) => { const v = builds.map((b) => b[key]); const t = dir === 'min' ? Math.min(...v) : Math.max(...v); return v.map((x) => x === t && new Set(v).size > 1); };
  const rows = CAT_ORDER.map((slug) => {
    const cells = builds.map((b) => b.items[slug]);
    const names = cells.map((c) => c?.name ?? '—');
    const differs = new Set(names).size > 1;
    return `<tr><th>${CAT_LABEL[slug]}</th>${cells.map((c) => `<td class="${differs ? 'diff' : ''}">${c ? `${esc(c.name)}<br><span class="muted">${money(c.price)}</span>` : '—'}</td>`).join('')}</tr>`;
  }).join('');
  const metric = (label, key, dir, fmt) => { const flags = best(key, dir); return `<tr><th>${label}</th>${builds.map((b, i) => `<td class="${flags[i] ? 'best' : ''}">${b[key] === null ? '—' : fmt(b[key])}</td>`).join('')}</tr>`; };
  root.innerHTML = `<div class="table-wrap"><table><thead><tr><th></th>${builds.map((b) => `<th style="color:#fff;font-size:.95rem;text-transform:none">${esc(b.name)}</th>`).join('')}</tr></thead><tbody>${rows}
  ${metric('Общая стоимость', 'totalPrice', 'min', money)}${metric('Оценка производительности', 'performanceScore', 'max', (v) => `${v} / 100`)}${metric('Баллов на 100 000 ₸', 'valuePer100k', 'max', (v) => v)}</tbody></table></div>
  <p class="muted" style="margin-top:10px;font-size:.85rem"><span class="chip acc">выделено</span> — отличающиеся комплектующие; <span class="chip ok">зелёным</span> — лучший показатель. Баллы условные.</p>
  <div class="card" style="margin-top:20px"><div class="chart-box"><canvas id="cmpChart"></canvas></div></div>`;
  if (window.Chart) {
    chart?.destroy();
    chart = new window.Chart($('#cmpChart'), {
      type: 'bar',
      data: { labels: builds.map((b) => b.name), datasets: [
        { label: 'Стоимость, тыс. ₸', data: builds.map((b) => Math.round(b.totalPrice / 1000)), backgroundColor: '#7c5cff', borderRadius: 8 },
        { label: 'Оценка (баллы)', data: builds.map((b) => b.performanceScore), backgroundColor: '#2f80ff', borderRadius: 8 }] },
      options: { maintainAspectRatio: false, plugins: { legend: { labels: { color: '#cbd5e1' } } }, scales: { x: { ticks: { color: '#94a3b8' }, grid: { display: false } }, y: { ticks: { color: '#94a3b8' }, grid: { color: '#262f40' } } } },
    });
  }
}
