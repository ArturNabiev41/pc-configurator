# PC Configurator

**Разработка системы интеллектуального подбора компьютерных комплектующих на основе бюджета и требований пользователя.**
Курсовой проект по ПМ4 «Разработка браузерных приложений», специальность 06130100 «Программное обеспечение (по видам)».

**Онлайн-версия:** [сайт на GitHub Pages](https://arturnabiev41.github.io/pc-configurator/) · [REST API на Render](https://pc-configurator-api-jeu5.onrender.com/api/health) · [сценарий показа](docs/DEMO.md)


Веб-приложение (REST API на Node.js + интерфейс), которое по бюджету в тенге и назначению подбирает три **совместимых** сборки ПК, считает условную оценку производительности и позволяет сохранять и сравнивать сборки.

## Актуальность
При самостоятельной сборке ПК нужно проверять сокет и чипсет, тип памяти, мощность блока питания, размеры корпуса и видеокарты, а также распределять бюджет. Приложение автоматизирует эти проверки.

## Цель и задачи
Цель — разработать систему подбора совместимых комплектующих. Задачи: спроектировать БД (5 сущностей) и REST API; реализовать регистрацию, JWT и роли; реализовать CRUD; создать алгоритм подбора с проверкой совместимости; создать интерфейс; написать автотесты и документацию.

## Технологии
Node.js ≥ 20.19 (ES Modules), Express 4, Prisma 7 ORM, PostgreSQL 16, Zod, JWT (jsonwebtoken), Argon2id, Helmet, CORS, rate limit; клиент: HTML5, CSS3, JavaScript, Fetch API, Chart.js; тесты: Jest, Supertest; Git/GitHub; Docker Compose.

## Структура проекта
```
pc-configurator/
├── client/                 # интерфейс (index.html, pages/, css/, js/, assets/)
├── server/
│   ├── src/                # config, routes, controllers, services, middleware, validators, utils, app.js, server.js
│   ├── prisma/             # schema.prisma, migrations/, seed.js, seed-data.js
│   ├── tests/              # Jest + Supertest
│   ├── scripts/            # apply-sql-migrations.js (запасной способ применить миграции)
│   ├── prisma.config.ts, package.json, .env.example
├── docs/                   # requirements-analysis, technical-specification, architecture, ER-diagram, API, access-matrix, performance-formula, defense-guide, explanatory-note-outline
├── docker-compose.yml, .gitignore, README.md
```
Архитектура: **Route → Controller → Service → Prisma → PostgreSQL** (подробнее в `docs/architecture.md`).

## База данных
Пять сущностей: **User**, **Category**, **Component**, **Build**, **BuildItem**. Деньги — `Decimal(12,2)`, характеристики — `JSONB` (структура проверяется Zod по категории), внешние ключи, индексы и CHECK-ограничения. Подробности — `docs/ER-diagram.md`.

### ER-диаграмма
```mermaid
erDiagram
    User ||--o{ Build : "создаёт (userId)"
    Category ||--o{ Component : "содержит (categoryId)"
    Build ||--|{ BuildItem : "состоит из (buildId)"
    Component ||--o{ BuildItem : "входит в (componentId)"

    User {
        int id PK
        string name
        string email UK
        string passwordHash
        enum role "user | admin"
        datetime createdAt
        datetime updatedAt
    }
    Category {
        int id PK
        string name UK
        string slug UK
        string description
        datetime createdAt
    }
    Component {
        int id PK
        string name
        string manufacturer
        int categoryId FK
        decimal price "Decimal(12,2)"
        json specifications
        string description
        string imageUrl
        datetime createdAt
        datetime updatedAt
    }
    Build {
        int id PK
        int userId FK
        string name
        decimal budget
        enum purpose
        decimal totalPrice
        string description
        datetime createdAt
        datetime updatedAt
    }
    BuildItem {
        int id PK
        int buildId FK
        int componentId FK
        int quantity
        decimal priceAtCreation
    }
```
(Картинка для пояснительной записки: `docs/er-diagram.png`.)

## Установка и запуск

### 1. Установите Node.js и PostgreSQL
- Node.js **20.19+** (рекомендуется 22 LTS): https://nodejs.org — проверка: `node -v`.
- PostgreSQL 16: https://www.postgresql.org/download/ (Windows: установщик EDB; Ubuntu: `sudo apt install postgresql`; macOS: `brew install postgresql@16`) **или** Docker: `DB_PASSWORD=придумайте_пароль docker compose up -d`.

### 2. Создайте пользователя и базы
```sql
-- psql -U postgres
CREATE USER pcconf WITH PASSWORD 'придумайте_пароль' CREATEDB;
CREATE DATABASE pc_configurator OWNER pcconf;
CREATE DATABASE pc_configurator_test OWNER pcconf;   -- для автотестов
```

### 3. Настройте .env
```bash
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
```
Откройте `server/.env` и задайте: пароль БД в `DATABASE_URL` и `TEST_DATABASE_URL`, длинный случайный `JWT_SECRET` (`node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`), пароли демо-аккаунтов. Файл `.env` нельзя публиковать в GitHub.

### 4. Prisma: клиент, миграции, seed
```bash
npx prisma generate        # выполняется и автоматически при npm install
npx prisma migrate deploy  # применяет prisma/migrations (для разработки: npx prisma migrate dev)
npm run db:seed            # категории, 193 комплектующих (реальные цены Казахстана, снимок 15.11.2026), админ, демо-пользователь, 2 демо-сборки (повторный запуск безопасен)
```
> Если `prisma migrate` недоступен (нет доступа к binaries.prisma.sh), примените те же SQL-файлы командой `npm run db:apply-sql`.
> Файл миграции `20260101000000_init` написан по `schema.prisma`; после установки на своём компьютере выполните `npx prisma migrate dev` — если схема и миграция совпадают, Prisma сообщит «Already in sync».

### 5. Запуск
```bash
npm start        # http://localhost:3000 — и API (/api), и интерфейс (client/)
npm run dev      # то же с автоперезапуском
```
Интерфейс раздаётся тем же сервером: откройте http://localhost:3000. (Если открываете `client/` через Live Server на порту 5500, API берётся с http://localhost:3000.)

### 6. Тесты
```bash
npm test         # Jest + Supertest, тестовая БД TEST_DATABASE_URL (данные в ней очищаются!)
```
Покрыто 93 теста: регистрация, вход, 401/403, CRUD комплектующих и сборок, чужие сборки, совместимость, подбор по бюджету, недостаточный бюджет.

## Демонстрационные данные для входа
Значения берутся из `.env` (по умолчанию из `.env.example`):

| Роль | Email | Пароль |
|---|---|---|
| admin | admin@pcconfigurator.kz | ChangeMe_Admin123 |
| user | user@pcconfigurator.kz | ChangeMe_User123 |

Смените пароли в `.env` до запуска seed. Цены в каталоге — **реальные цены магазина alfa.kz (Казахстан) на 15.11.2026**, минимальная по модели; это снимок на дату, а не актуальный прайс. Характеристики определены по названиям моделей, длины видеокарт и габариты корпусов/кулеров — ориентировочные. Исходные строки: `server/prisma/price-data/`. При повторном `npm run db:seed` старый демо-каталог удаляется (если он не используется в сборках обычных пользователей).

## Проверка API (CRUD, JWT, права user/admin)
```bash
B=http://localhost:3000/api
# 1) Получить JWT
TOKEN=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"email":"user@pcconfigurator.kz","password":"ChangeMe_User123"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).accessToken")
# 2) Чтение (guest) и связанная категория
curl -s "$B/components?category=cpu&limit=2"; curl -s $B/components/3
# 3) Без JWT → 401
curl -i -X POST $B/components -H 'Content-Type: application/json' -d '{}'
# 4) user на admin-маршруте → 403
curl -i -X POST $B/components -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{}'
# 5) admin: получить токен, создать / изменить / удалить комплектующее
ADMIN=$(curl -s -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"email":"admin@pcconfigurator.kz","password":"ChangeMe_Admin123"}' | node -pe "JSON.parse(require('fs').readFileSync(0)).accessToken")
curl -s -X PATCH $B/components/3 -H "Authorization: Bearer $ADMIN" -H 'Content-Type: application/json' -d '{"price":48000}'
# 6) Подбор сборки (guest)
curl -s -X POST $B/configurator/recommend -H 'Content-Type: application/json' -d '{"budget":500000,"purpose":"gaming"}'
# 7) Свои сборки
curl -s $B/builds -H "Authorization: Bearer $TOKEN"
```
Те же сценарии можно выполнить в Postman (заголовок `Authorization: Bearer <accessToken>`).

## Система ролей
Guest — каталог, категории, подбор. User — плюс создание, изменение, удаление и сравнение **своих** сборок. Admin — плюс управление каталогом и категориями, пользователи, статистика, все сборки. Регистрация всегда даёт роль `user`. Полная матрица: `docs/access-matrix.md`.

## Алгоритм подбора
Фильтрация каталога → перебор совместимых сочетаний CPU × плата × ОЗУ × GPU → добор накопителя, корпуса, БП и охлаждения → стоимость и баллы → выбор трёх вариантов (экономичная, сбалансированная, максимальная). Проверки совместимости (13 правил): сокет, чипсет, тип и объём ОЗУ, слоты, форм-фактор платы/корпуса/БП, длина видеокарты, мощность БП с запасом 30%, интерфейс накопителя, сокет и мощность охлаждения, размещение кулера. Несовместимые наборы в ответ не попадают.

### Формула оценки производительности
`Оценка = wCPU·CPU + wGPU·GPU + wRAM·RAM + wSSD·SSD` (0–100), веса зависят от назначения (для игр GPU 0.5, CPU 0.3, RAM 0.1, SSD 0.1). Это **условные баллы**, а не FPS. Подробно — `docs/performance-formula.md`.

## REST API
Полная документация с примерами запросов/ответов, заголовками, статусами и ошибками — **`docs/API.md`**. Сводка (доступ: G — гость, U — user, A — admin):

| Метод | URL | Доступ | Назначение | Успех | Ошибки |
|---|---|:-:|---|:-:|---|
| POST | /api/auth/register | G | Регистрация (роль всегда user) | 201 | 400, 409 |
| POST | /api/auth/login | G | Вход, выдача JWT | 200 | 400, 401 |
| GET | /api/auth/me | U, A | Профиль | 200 | 401 |
| GET | /api/categories, /api/categories/:id | G | Категории (с комплектующими) | 200 | 400, 404 |
| POST / PATCH / DELETE | /api/categories[/:id] | A | Управление категориями | 201 / 200 | 400, 401, 403, 404, 409 |
| GET | /api/components | G | Каталог: q, category, manufacturer, minPrice, maxPrice, sort, page, limit | 200 | 400 |
| GET | /api/components/:id, /popular, /manufacturers | G | Карточка, популярные, производители | 200 | 400, 404 |
| POST / PATCH / DELETE | /api/components[/:id] | A | CRUD комплектующих | 201 / 200 | 400, 401, 403, 404, 409 |
| GET | /api/builds | U, A | Свои сборки (A: ?scope=all) | 200 | 401, 403 |
| GET / PATCH / DELETE | /api/builds/:id | владелец, A | Просмотр, изменение, удаление | 200 | 400, 401, 403, 404 |
| POST | /api/builds | U, A | Сохранить сборку (проверка совместимости) | 201 | 400, 401 |
| POST | /api/builds/compare | U, A | Сравнение 2–3 сборок | 200 | 400, 401, 403, 404 |
| POST | /api/configurator/recommend | G | Подбор трёх сборок | 200 | 400 |
| POST | /api/configurator/check | G | Проверка совместимости набора | 200 | 400 |
| GET | /api/admin/stats, /api/admin/users | A | Статистика, пользователи | 200 | 401, 403 |
| GET | /api/stats, /api/health | G | Публичная статистика, проверка | 200 | — |

Защищённые запросы: `Authorization: Bearer <accessToken>`. Формат ошибок: `{ "error": { "code", "message", "details" } }`.

## Страницы интерфейса
Главная · Каталог · Страница комплектующего · Подбор ПК (4 шага) · Моя конфигурация · Личный кабинет · Просмотр сборки · Сравнение · Вход / Регистрация · Админ-панель.

## Решение распространённых проблем
| Проблема | Решение |
|---|---|
| `Ошибка конфигурации (.env)` | Скопируйте `.env.example` в `.env`, задайте `JWT_SECRET` (≥16 символов) и `DATABASE_URL` |
| `ECONNREFUSED 127.0.0.1:5432` | PostgreSQL не запущен: запустите службу / `docker compose up -d` |
| `password authentication failed` | Пароль в `DATABASE_URL` не совпадает с паролем пользователя pcconf |
| `relation "User" does not exist` | Не применены миграции: `npx prisma migrate deploy` |
| `@prisma/client did not initialize` | Выполните `npx prisma generate` |
| Ошибка скачивания движков Prisma (403) | Сеть блокирует binaries.prisma.sh; используйте другую сеть или `npm run db:apply-sql` |
| Тесты: `TEST_DATABASE_URL` | Создайте базу `pc_configurator_test` и укажите её в .env |
| Пустой каталог | Выполните `npm run db:seed` |
| Порт 3000 занят | Измените `PORT` в .env |

## Загрузка в GitHub
```bash
git init && git add . && git status   # убедитесь, что .env и node_modules не попали в список
git commit -m "PC Configurator" && git branch -M main
git remote add origin https://github.com/<логин>/pc-configurator.git && git push -u origin main
```

## Публикация: GitHub + GitHub Pages + Render

Сайт состоит из двух частей: статический клиент (GitHub Pages) и API с PostgreSQL (Render). Подробный сценарий показа — в [docs/DEMO.md](docs/DEMO.md).

1. **GitHub.** Создайте пустой репозиторий `pc-configurator` (без README), затем в папке проекта:
   ```bash
   git init && git add . && git commit -m "PC Configurator"
   git branch -M main
   git remote add origin https://github.com/ArturNabiev41/pc-configurator.git
   git push -u origin main
   ```
   Файл `.env` в репозиторий не попадает (он в `.gitignore`).
2. **Render (БД + API).** Render → New → **Blueprint** → выберите репозиторий; `render.yaml` создаст PostgreSQL `pc-configurator-db` и веб-сервис `pc-configurator-api`. Когда спросит значения: `CORS_ORIGIN` = `https://arturnabiev41.github.io`, `ADMIN_PASSWORD`, `DEMO_USER_PASSWORD` — свои. При старте автоматически выполняются миграции и наполнение каталога. Проверка: `https://<сервис>.onrender.com/api/health`.
3. **GitHub Pages.** В репозитории: Settings → **Pages** → Source: **GitHub Actions**. Затем Settings → Secrets and variables → Actions → **Variables** → New: `API_URL` = `https://<сервис>.onrender.com/api`. Вкладка Actions → *Deploy to GitHub Pages* → Run workflow. Сайт: `https://arturnabiev41.github.io/pc-configurator/`.

Клиент для Pages собирается скриптом `scripts/build-pages.mjs` (добавляет префикс подпапки и адрес API). Локально проект работает как раньше.

## Ограничения
Цены — снимок alfa.kz от 15.11.2026, характеристики выведены по названиям моделей, изображения — иллюстрации с названием бренда (не фото; реальные ссылки на фото можно указать в админ-панели в поле «URL изображения»); правила совместимости упрощены (не учитываются версии BIOS, VRM, кабели питания); баллы производительности условные; пояснительная записка и презентация создаются отдельно (см. `docs/explanatory-note-outline.md`).
