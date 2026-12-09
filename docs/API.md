# REST API PC Configurator

Базовый URL: `http://localhost:3000/api`. Все запросы и ответы — JSON (`Content-Type: application/json`).
Защищённые маршруты требуют заголовок `Authorization: Bearer <accessToken>` (токен выдаёт `/auth/login` или `/auth/register`).

**Формат ошибки (единый):** `{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [ … ] } }`

| Статус | Когда |
|---|---|
| 200 | Успешно |
| 201 | Создано |
| 400 | Некорректные данные (Zod), несовместимая/неполная сборка, недостаточный бюджет |
| 401 | Нет/неверный/просроченный токен, неверный пароль |
| 403 | Недостаточно прав или чужой ресурс |
| 404 | Ресурс или маршрут не найден |
| 409 | Конфликт: дубликат email/slug/названия, удаление используемой записи |
| 500 | Внутренняя ошибка (детали не раскрываются) |

Условное обозначение доступа: **G** — guest (без токена), **U** — user, **A** — admin.

---
## 1. Авторизация

### POST /auth/register — регистрация (G)
Роль всегда `user`; поле `role` в теле игнорируется. Пароль: 8–72 символа, буква и цифра. Пароль хранится как Argon2id-хеш.

Request:
```json
{ "name": "Алия", "email": "aliya.demo@example.com", "password": "Strong123" }
```
Response 201:
```json
{
  "user": { "id": 34, "name": "Алия", "email": "aliya.demo@example.com", "role": "user", "createdAt": "2026-11-12T03:35:53.289Z" },
  "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.<payload>.<signature>"
}
```
Ошибки: 400 (валидация), 409 `EMAIL_TAKEN`.

### POST /auth/login — вход (G)
Request: `{ "email": "user@pcconfigurator.kz", "password": "ChangeMe_User123" }`
Response 200: как у register (`user` + `accessToken`). Ошибки: 400, 401 «Неверный email или пароль» (одинаково для неверного email и пароля).

### GET /auth/me — текущий пользователь (U, A)
Headers: `Authorization: Bearer <accessToken>`.
Response 200:
```json
{ "user": { "id": 2, "name": "Демо Пользователь", "email": "user@pcconfigurator.kz", "role": "user", "createdAt": "…", "buildsCount": 2 } }
```
Ошибки: 401.

---
## 2. Категории

### GET /categories (G) — список
Response 200: `{ "data": [ { "id": 1, "name": "Процессоры", "slug": "cpu", "description": "…", "createdAt": "…", "componentsCount": 17 } ] }`

### GET /categories/:id (G) — категория с комплектующими (Prisma include)
Response 200: категория + `componentsCount` + `components` (до 50: id, name, manufacturer, price, imageUrl). Ошибки: 400 (id не число), 404.

### POST /categories (A)
Request: `{ "name": "Мониторы", "slug": "monitor", "description": "Дисплеи" }` → 201 `{ "data": {…} }`. Ошибки: 400, 401, 403, 409 (дубликат name/slug).

### PATCH /categories/:id (A)
Request: любое подмножество полей, например `{ "description": "Новое описание" }` → 200. Ошибки: 400 (пустое тело), 401, 403, 404, 409.

### DELETE /categories/:id (A)
→ 200 `{ "message": "Категория удалена" }`. Ошибки: 401, 403, 404, 409 (в категории есть комплектующие).

---
## 3. Комплектующие (основная сущность, полный CRUD)

### GET /components (G) — каталог
Query: `q` (поиск по названию/производителю), `category` (slug), `categoryId`, `manufacturer`, `minPrice`, `maxPrice`, `sort` (`price_asc|price_desc|name_asc|name_desc|newest`, по умолчанию `name_asc`), `page` (1), `limit` (12, максимум 100).
Пример: `GET /components?category=cpu&manufacturer=AMD&sort=price_asc&page=1&limit=1`
Response 200:
```json
{
  "data": [{
    "id": 1, "name": "AMD Ryzen 5 5500", "manufacturer": "AMD", "categoryId": 1, "price": 38000,
    "specifications": { "socket": "AM4", "cores": 6, "threads": 12, "baseFrequency": 3.6, "boostFrequency": 4.2, "tdp": 65,
      "memoryTypes": ["DDR4"], "supportedChipsets": ["A520","B450","B550","X570"], "integratedGraphics": false, "perfScore": 38 },
    "description": "6-ядерный (12 потоков) процессор для сокета AM4…", "imageUrl": "/assets/img/cpu.svg",
    "createdAt": "2026-11-11T15:54:22.341Z", "updatedAt": "2026-11-11T15:54:22.341Z",
    "category": { "id": 1, "name": "Процессоры", "slug": "cpu" }
  }],
  "meta": { "page": 1, "limit": 1, "total": 17, "totalPages": 17 }
}
```
Ошибки: 400 (недопустимые параметры).

### GET /components/manufacturers (G)
Query: `category` (slug, необязательно). Response 200: `{ "data": ["AMD", "Intel"] }`.

### GET /components/popular (G)
Query: `limit` (1–20, по умолчанию 6). Сортировка по числу вхождений в сборки. Response 200: `{ "data": [ {…component, "usedInBuilds": 2 } ] }`.

### GET /components/:id (G)
Response 200: `{ "data": { …component, "category": {…}, "usedInBuilds": 1 } }`. Ошибки: 400, 404.

### POST /components (A)
Headers: Authorization + Content-Type. Характеристики проверяются Zod-схемой категории.
Request:
```json
{ "name": "AMD Ryzen 5 7500F", "manufacturer": "AMD", "categoryId": 1, "price": 69000,
  "specifications": { "socket": "AM5", "cores": 6, "threads": 12, "baseFrequency": 3.7, "boostFrequency": 5.0, "tdp": 65,
    "memoryTypes": ["DDR5"], "supportedChipsets": ["A620","B650"], "integratedGraphics": false, "perfScore": 58 },
  "description": "Процессор AM5", "imageUrl": "/assets/img/cpu.svg" }
```
Response 201: `{ "data": { …созданное комплектующее с category } }`.
Ошибки: 400 (в `details` — поля `specifications.*`), 401, 403, 409 (такое название уже есть в категории).

### PATCH /components/:id (A)
Request: любое подмножество полей, например `{ "price": 49990 }`. Если передан `specifications` — заменяется целиком и валидируется. Response 200: `{ "data": {…} }`. Ошибки: 400, 401, 403, 404, 409.

### DELETE /components/:id (A)
Response 200: `{ "message": "Комплектующее удалено" }`. Ошибки: 401, 403, 404, 409 (используется в сборках).

---
## 4. Сборки (все маршруты требуют JWT)

Владелец определяется по токену (`req.user.id`); `userId` в теле запроса не принимается.

### GET /builds (U, A)
Query: `page`, `limit`, `purpose`, `scope=own|all` (`all` — только A). Response 200: `{ "data": [build…], "meta": {…} }`. Ошибки: 401, 403 (`scope=all` у user).

### GET /builds/:id (владелец или A)
Response 200 (сокращённо):
```json
{ "data": {
  "id": 1, "userId": 2, "name": "Игровой ПК за 350 000 ₸", "budget": 350000, "purpose": "gaming", "purposeLabel": "Игры",
  "totalPrice": 337000, "description": "…", "performanceScore": 49,
  "items": [ { "id": 1, "quantity": 1, "priceAtCreation": 76000, "component": { "id": 4, "name": "AMD Ryzen 7 5700X", "price": 76000, "category": { "slug": "cpu" } } } ],
  "analysis": { "performance": { "score": 49, "breakdown": { "cpu": 54, "gpu": 34, "ram": 66, "storage": 77 }, "valuePer100k": 14.5 },
                "compatibility": { "compatible": true, "complete": true, "checks": [ { "id": "cpu-socket", "ok": true, "detail": "Совместимо" } ] } } } }
```
Ошибки: 400, 401, 403 (чужая), 404.

### POST /builds (U, A)
Request:
```json
{ "name": "Мой игровой ПК", "budget": 450000, "purpose": "gaming", "description": "для учёбы",
  "componentIds": [4, 24, 31, 50, 62, 75, 85, 96] }
```
Сервер проверяет: комплектующие существуют, по одному на категорию, набор полный и совместимый; стоимость считает сам. Response 201: `{ "data": build }` (с `analysis`).
Ошибки: 400 (`VALIDATION_ERROR`, `INCOMPLETE_BUILD`, `INCOMPATIBLE_BUILD` с `details.errors`), 401.

### PATCH /builds/:id (владелец или A)
Request: любое подмножество `name`, `budget`, `purpose`, `description`, `componentIds` (при замене состава — повторная проверка и пересчёт стоимости). Response 200. Ошибки: 400, 401, 403, 404.

### DELETE /builds/:id (владелец или A)
Response 200: `{ "message": "Сборка удалена" }` (позиции удаляются каскадно). Ошибки: 401, 403, 404.

### POST /builds/compare (U — свои, A — любые)
Request: `{ "buildIds": [1, 2] }` (2–3 уникальных ID).
Response 200:
```json
{ "data": {
  "categories": ["cpu","gpu","motherboard","ram","storage","psu","case","cooler"],
  "builds": [ { "id": 1, "name": "…", "purpose": "gaming", "budget": 350000, "totalPrice": 337000, "performanceScore": 49, "valuePer100k": 14.5,
                "items": { "cpu": { "id": 4, "name": "AMD Ryzen 7 5700X", "manufacturer": "AMD", "price": 76000, "specifications": {…} } } } ],
  "summary": { "lowestPriceBuildId": 1, "highestPerformanceBuildId": 2, "bestValueBuildId": 1 } } }
```
Ошибки: 400 (меньше 2 / больше 3 / повторы), 401, 403 (чужая сборка), 404.

---
## 5. Интеллектуальный подбор (G)

### POST /configurator/recommend
Request:
```json
{ "budget": 500000, "purpose": "gaming", "cpuManufacturer": "AMD", "gpuManufacturer": "NVIDIA", "ramCapacity": 32, "storageCapacity": 1000 }
```
`purpose`: `gaming|office|programming|video_editing|design|universal`. Вместо `purpose` можно передать `purposes` — массив из 1–3 назначений (например `["gaming","programming"]`): веса оценки усредняются, требования берутся самые строгие; в `meta` возвращаются `purposes` и `purposeLabel` («Игры + Программирование»). Необязательные поля: `cpuManufacturer` (AMD/Intel), `gpuManufacturer` (NVIDIA/AMD), `ramCapacity` (16/32/64), `storageCapacity` (500/1000/2000).
Response 200 (реальный ответ, сокращён):
```json
{
  "builds": [{
    "tier": "balanced", "title": "Сбалансированная сборка",
    "items": [ { "category": { "slug": "cpu", "label": "Процессор" }, "component": { "id": 4, "name": "AMD Ryzen 7 5700X", "manufacturer": "AMD", "price": 76000, "specifications": {…} }, "price": 76000 }, "…ещё 7 позиций…" ],
    "totalPrice": 416000, "remainingBudget": 84000, "budgetUsagePercent": 83.2,
    "performance": { "score": 56, "breakdown": { "cpu": 54, "gpu": 46, "ram": 82, "storage": 82 }, "weights": { "gpu": 0.5, "cpu": 0.3, "ram": 0.1, "storage": 0.1 }, "valuePer100k": 13.5 },
    "compatibility": { "compatible": true, "checks": [ { "id": "cpu-socket", "label": "Сокет процессора и материнской платы", "ok": true, "detail": "Совместимо" } ] },
    "reasoning": [ "Лучшее соотношение цены и производительности: …", "Назначение «Игры»: вес в оценке — …" ]
  }, "…economy и max…"],
  "meta": { "budget": 500000, "purpose": "gaming", "purposeLabel": "Игры", "preferences": { "cpuManufacturer": "AMD", "gpuManufacturer": "NVIDIA", "ramCapacity": 32, "storageCapacity": 1000 },
            "combinationsEvaluated": 920, "candidatesWithinBudget": 250, "disclaimer": "Баллы производительности условные…" }
}
```
Ошибки: 400 `VALIDATION_ERROR`; 400 `INSUFFICIENT_BUDGET`:
```json
{ "error": { "code": "INSUFFICIENT_BUDGET", "message": "Бюджета недостаточно: минимальная совместимая сборка для выбранных требований стоит около 196 000 ₸.", "details": { "budget": 100000, "minimumBudget": 196000 } } }
```
400 `NO_COMPATIBLE_BUILD` — предпочтениям не соответствует ни одна совместимая сборка.

### POST /configurator/check
Проверка совместимости произвольного набора. Request: `{ "componentIds": [3, 31, 50] }`. Response 200: `{ "data": { "duplicates": [], "compatibility": { "compatible": true, "complete": false, "missing": [ {"slug":"psu","label":"Блок питания"} ], "checks": […], "errors": [] }, "totalPrice": 117000, "performance": null } }`. Ошибки: 400 (ID не найдены).

---
## 6. Служебные

| Метод и URL | Доступ | Назначение |
|---|---|---|
| GET /health | G | `{ "status": "ok" }` |
| GET /stats | G | `{ "data": { "components", "categories", "builds", "users" } }` для главной |
| GET /admin/stats | A | Сводка: totals, componentsByCategory, buildsByPurpose, средние цены, последние сборки/пользователи |
| GET /admin/users | A | Пользователи (`page`, `limit`), без passwordHash, с `buildsCount`. Ошибки: 401, 403 |

Примеры ошибок: без токена — `401 {"error":{"code":"UNAUTHORIZED","message":"Отсутствует заголовок Authorization: Bearer <accessToken>"}}`; user на admin-маршруте — `403 {"error":{"code":"FORBIDDEN","message":"Недостаточно прав для выполнения операции"}}`.
