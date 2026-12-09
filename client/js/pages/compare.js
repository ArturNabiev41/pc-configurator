import { api } from '../api.js';
import { mountLayout, guard, $, param, spinner, errMsg, esc } from '../ui.js';
import { renderComparison } from '../compare-view.js';
mountLayout('account');
if (guard()) (async () => {
  const ids = (param('ids') || '').split(',').map(Number).filter(Boolean);
  if (ids.length < 2) return ($('#root').innerHTML = '<div class="alert">Выберите 2–3 сборки в <a href="/pages/account.html">личном кабинете</a>.</div>');
  $('#root').innerHTML = spinner();
  try {
    const { data } = await api.post('/builds/compare', { buildIds: ids });
    renderComparison($('#root'), data.builds);
  } catch (e) { $('#root').innerHTML = `<div class="alert">${esc(errMsg(e))}</div>`; }
})();
