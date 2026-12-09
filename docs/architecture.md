# Архитектура PC Configurator

```
Браузер (client/: HTML + CSS + JS, Fetch API, Chart.js)
        │  JSON по HTTP, заголовок Authorization: Bearer <JWT>
        ▼
Express (server/src/app.js)  ── helmet, cors, express.json
        │
Route ──► Middleware (requireAuth, requireRole, validate Zod) ──► Controller ──► Service ──► Prisma Client ──► PostgreSQL
 routes/        middleware/                                       controllers/   services/   config/prisma.js
        ▲
        └── errorHandler (единый JSON-формат ошибок 400/401/403/404/409/500)
```

## Слои
| Каталог | Ответственность |
|---|---|
| `routes/` | URL и HTTP-методы, подключение middleware |
| `middleware/` | `auth.js` (requireAuth, requireRole, optionalAuth), `validate.js`, `errorHandler.js`, `rateLimit.js` |
| `validators/` | Zod-схемы тела/параметров и схемы характеристик по категориям |
| `controllers/` | Тонкий слой: берёт проверенные данные, вызывает сервис, формирует ответ и статус |
| `services/` | Вся бизнес-логика: `auth`, `category`, `component`, `build`, `compatibility`, `performance`, `configurator`, `admin` |
| `config/` | `env.js` (проверка .env), `prisma.js` (клиент + адаптер pg) |
| `utils/` | `AppError`, `asyncHandler`, константы |
| `prisma/` | `schema.prisma`, `migrations/`, `seed.js`, `seed-data.js` |
| `client/` | Статический многостраничный интерфейс, раздаётся тем же Express |

## Основные решения
- **Бизнес-логика — только в services.** Алгоритм подбора: `configurator.service.js`; правила совместимости: `compatibility.service.js`; баллы: `performance.service.js`.
- **JWT (HS256)**, срок жизни из `JWT_EXPIRES_IN`; в `sub` — id пользователя. Middleware перечитывает пользователя из БД, роль берётся оттуда.
- **Argon2id** для паролей (параметры OWASP, настраиваются через .env).
- **Целостность**: FK, UNIQUE, CHECK, Decimal для денег; сервер сам считает стоимость сборки и фиксирует `priceAtCreation`.
- **Prisma 7** с драйвер-адаптером `@prisma/adapter-pg` (подключение к PostgreSQL через `pg`).
- **Безопасность HTTP**: helmet (CSP), CORS, rate limit на /auth, лимит размера тела 100 КБ, отсутствие stack trace в ответах.

## Как работает подбор (кратко)
1. Загрузка каталога из PostgreSQL → фильтрация по назначению и предпочтениям.
2. Перебор «ядер» CPU × плата × ОЗУ × GPU только из совместимых пар.
3. Для каждого ядра дешёвое доукомплектование: накопитель, корпус, БП, охлаждение (с теми же проверками).
4. Оценка стоимости и баллов; отбор по бюджету; выбор трёх вариантов; независимая финальная проверка совместимости перед ответом.
