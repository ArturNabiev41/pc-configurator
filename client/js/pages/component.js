import { api } from '../api.js';
import { mountLayout, $, param, money, esc, specsList, spinner, errMsg, toast, draft, CAT_LABEL } from '../ui.js';
mountLayout('catalog');
(async () => {
  $('#root').innerHTML = spinner();
  try {
    const { data: c } = await api.get(`/components/${Number(param('id'))}`);
    document.title = `${c.name} — PC Configurator`;
    const slug = c.category.slug;
    $('#root').innerHTML = `<a class="muted" href="/pages/catalog.html?category=${slug}">← ${esc(c.category.name)}</a>
    <div class="grid g2" style="margin-top:20px;align-items:start"><div class="card" style="padding:0;overflow:hidden"><img src="${esc(c.imageUrl || `/assets/img/${slug}.svg`)}" alt="${esc(c.name)}"></div>
    <div><span class="chip acc">${esc(c.category.name)}</span><h1 style="font-size:2rem;margin-top:12px">${esc(c.name)}</h1><p>Производитель: <b style="color:#fff">${esc(c.manufacturer)}</b></p>
    <div style="font-size:2.2rem;font-weight:800;margin-bottom:12px">${money(c.price)}</div><p>${esc(c.description || '')}</p>
    <div class="actions"><button class="btn btn-primary" id="add">Добавить в конфигурацию</button><a class="btn" href="/pages/builder.html">Моя конфигурация</a></div>
    <p class="muted" style="margin-top:12px;font-size:.85rem">Используется в сборках: ${c.usedInBuilds}. Цена демонстрационная.</p></div></div>
    <div class="card" style="margin-top:26px"><h3>Характеристики</h3>${specsList(c.specifications)}</div>`;
    $('#add').onclick = () => { draft.set(slug, c.id); toast(`${CAT_LABEL[slug] || c.category.name} добавлен(а) в конфигурацию`, 'ok'); };
  } catch (e) { $('#root').innerHTML = `<div class="alert">${errMsg(e)}</div><a class="btn" href="/pages/catalog.html">В каталог</a>`; }
})();
