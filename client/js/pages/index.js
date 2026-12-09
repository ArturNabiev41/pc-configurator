import { api } from '../api.js';
import { mountLayout, $, $$, componentCard, icons, money, esc, spinner, CAT_LABEL } from '../ui.js';
mountLayout('home');
$$('[data-i]').forEach((e) => (e.innerHTML = icons[e.dataset.i]));
api.get('/stats').then(({ data }) => {
  $('#stats').innerHTML = [['components', 'комплектующих в каталоге'], ['categories', 'категорий'], ['builds', 'сохранённых сборок'], ['users', 'пользователей']].map(([k, t]) => `<div class="stat"><b>${data[k]}</b><span class="muted">${t}</span></div>`).join('');
}).catch(() => {});
$('#popular').innerHTML = spinner();
api.get('/components/popular?limit=8').then(({ data }) => ($('#popular').innerHTML = data.map(componentCard).join(''))).catch(() => ($('#popular').innerHTML = '<div class="empty">Не удалось загрузить</div>'));
$('#examples').innerHTML = spinner();
const ex = [{ budget: 250000, purpose: 'gaming', title: 'Старт: игры', pick: 'economy' }, { budget: 500000, purpose: 'gaming', title: 'Игровой ПК', pick: 'balanced' }, { budget: 800000, purpose: 'video_editing', title: 'Видеомонтаж', pick: 'balanced' }];
Promise.all(ex.map((e) => api.post('/configurator/recommend', { budget: e.budget, purpose: e.purpose }).then((r) => ({ e, b: r.builds.find((x) => x.tier === e.pick) || r.builds[0] })).catch(() => null))).then((rs) => {
  $('#examples').innerHTML = rs.filter(Boolean).map(({ e, b }) => `<div class="card tier"><span class="chip acc">${esc(e.title)}</span><h3>${money(b.totalPrice)} <span class="muted" style="font-weight:400">из ${money(e.budget)}</span></h3>
  <div class="muted" style="font-size:.9rem">${b.items.filter((i) => ['cpu', 'gpu', 'ram'].includes(i.category.slug)).map((i) => `${CAT_LABEL[i.category.slug]}: ${esc(i.component.name)}`).join('<br>')}</div>
  <div class="bar"><i style="width:${b.performance.score}%"></i></div><div class="muted" style="font-size:.85rem">Оценка ${b.performance.score}/100 условных баллов</div>
  <a class="btn btn-sm" href="/pages/configurator.html?budget=${e.budget}&purpose=${e.purpose}">Подобрать похожую</a></div>`).join('') || '<div class="empty">Нет данных</div>';
});
