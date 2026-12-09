import { api, auth } from '../api.js';
import { mountLayout, $, errMsg, esc } from '../ui.js';
mountLayout('');
const mode = 'register';
$('#form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = Object.fromEntries(new FormData(e.target));
  $('#alert').innerHTML = '';
  const btn = e.target.querySelector('button'); btn.disabled = true;
  try {
    const r = await api.post('/auth/' + mode, f);
    auth.set(r.accessToken, r.user);
    const next = new URLSearchParams(location.search).get('next');
    location.href = next && next.startsWith('/') ? next : '/pages/account.html';
  } catch (err) { $('#alert').innerHTML = '<div class="alert">' + esc(errMsg(err)) + '</div>'; btn.disabled = false; }
});
