// BASE и API_BASE при публикации на GitHub Pages подставляет scripts/build-pages.mjs.
// BASE — префикс подпапки сайта (на GitHub Pages: '/имя-репозитория'), локально пусто.
export const BASE = '';
// Если клиент открыт через Live Server (порт 5500), API берётся с сервера на 3000, иначе — тот же origin
export const API_BASE = location.port === '5500' ? 'http://localhost:3000/api' : '/api';
