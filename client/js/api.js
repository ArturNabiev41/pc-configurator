import { API_BASE, BASE } from './config.js';

// На GitHub Pages сайт лежит в подпапке (/repo/), поэтому пути картинок из БД получают префикс
const fixPaths = (v) => {
  if (!BASE) return v;
  if (typeof v === 'string') return /^\/assets\//.test(v) ? BASE + v : v;
  if (Array.isArray(v)) return v.map(fixPaths);
  if (v && typeof v === 'object') { for (const k of Object.keys(v)) v[k] = fixPaths(v[k]); }
  return v;
};

export class ApiError extends Error {
  constructor(status, body) {
    super(body?.error?.message || 'Ошибка запроса');
    this.status = status;
    this.code = body?.error?.code;
    this.details = body?.error?.details;
  }
}

export const auth = {
  get token() { try { return localStorage.getItem('pc_token'); } catch { return null; } },
  get user() { try { return JSON.parse(localStorage.getItem('pc_user') || 'null'); } catch { return null; } },
  set(token, user) { localStorage.setItem('pc_token', token); localStorage.setItem('pc_user', JSON.stringify(user)); },
  clear() { localStorage.removeItem('pc_token'); localStorage.removeItem('pc_user'); },
};

async function request(method, path, body) {
  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (auth.token) headers.Authorization = `Bearer ${auth.token}`;
  let res;
  try {
    res = await fetch(API_BASE + path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError(0, { error: { message: 'Нет связи с сервером. Проверьте, что backend запущен.' } });
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && auth.token) { auth.clear(); }
    throw new ApiError(res.status, data);
  }
  return fixPaths(data);
}

export const api = {
  get: (p) => request('GET', p),
  post: (p, b) => request('POST', p, b ?? {}),
  patch: (p, b) => request('PATCH', p, b),
  del: (p) => request('DELETE', p),
};

export const qs = (obj) => {
  const p = new URLSearchParams();
  Object.entries(obj).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
  const s = p.toString();
  return s ? `?${s}` : '';
};
