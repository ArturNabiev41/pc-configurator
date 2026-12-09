# Анализ требований колледжа (ПМ4)

Источники: «Техническое задание по выполнению курсовой работы» (ТЗ) и «Методические рекомендации» (МР), ТОО «Колледж Хекслет», 2026. Нумерация пунктов — по документам.

## Таблица соответствия

| Требование колледжа | Как реализовано | Где находится в проекте |
|---|---|---|
| ТЗ 1.1, МР 1.3: работающее документированное серверное приложение REST API | Express REST API + документация всех endpoint | `server/src`, `docs/API.md`, `README.md` |
| ТЗ 1.2: HTTP, PostgreSQL, Prisma, CRUD, регистрация и вход, JWT, роли, обработка ошибок, тестирование | Реализовано всё перечисленное | `server/src/*`, `server/tests` |
| ТЗ 2.3, МР 2.5: 3–5 сущностей, включая User; ≥2 связаны FK | 5 сущностей: User, Category, Component, Build, BuildItem; 4 связи по FK | `server/prisma/schema.prisma`, `docs/ER-diagram.md` |
| ТЗ 3.1, МР 1.5: JS ES Modules, Node.js, Express, Prisma, PostgreSQL, Git/GitHub | `"type": "module"`, Express 4, Prisma 7, PostgreSQL 16 | `server/package.json`, `.gitignore` |
| ТЗ 3.2, МР 3.7: полный CRUD основной сущности (GET список, GET по ID, POST, PATCH, DELETE) | Основная сущность — Component | `routes/component.routes.js`, `services/component.service.js` |
| ТЗ 3.2: чтение связанной сущности и ≥1 запрос Prisma include/select | `include: { category }`, `_count`, `select` в списке, категории с товарами, сборки с позициями | `component.service.js`, `category.service.js`, `build.service.js` |
| ТЗ 3.3: JSON в запросах и ответах; проверка полей и типов | `express.json`, Zod-схемы, проверка характеристик по категории | `validators/*`, `middleware/validate.js` |
| ТЗ 3.3: централизованная обработка ошибок, статусы 200, 201, 400, 401, 403, 404, 409, 500 | Единый `errorHandler`, формат `{error:{code,message,details}}`, обработка Zod/JWT/Prisma | `middleware/errorHandler.js`, `utils/errors.js` |
| ТЗ 3.4, МР 3.7: модель User (уникальный email, имя, роль, хеш пароля) | `User.email @unique`, `role`, `passwordHash`; регистрация даёт только `user` | `prisma/schema.prisma`, `services/auth.service.js` |
| ТЗ 3.5: POST /api/auth/register, POST /api/auth/login, безопасная проверка пароля, JWT, requireAuth, requireRole | Реализовано; Argon2id; JWT HS256 | `routes/auth.routes.js`, `middleware/auth.js` |
| ТЗ 3.6, МР 3.11: guest/user/admin; нельзя доверять userId клиента; не возвращать passwordHash; не публиковать секреты | Владелец = `req.user.id`; `publicUser()` без хеша; `.env` в `.gitignore` | `build.service.js`, `auth.service.js`, `docs/access-matrix.md` |
| ТЗ 3.7: разделение routes, controllers, services, middleware, config; структура БД в schema.prisma | Структура соблюдена, дополнительно validators, utils | `server/src/`, `docs/architecture.md` |
| ТЗ 3.8: .gitignore, .env.example, способ создания БД, тестовые данные, воспроизводимый запуск | Есть; seed идемпотентный; docker-compose для PostgreSQL | `.gitignore`, `server/.env.example`, `server/prisma/seed.js`, `docker-compose.yml`, `README.md` |
| ТЗ 3.9, МР 3.10: ER-диаграмма с PK/FK в пояснительной записке и README (одна и та же) | Mermaid в README и docs + PNG для записки | `README.md`, `docs/ER-diagram.md`, `docs/er-diagram.png` |
| ТЗ 4.1, МР 3.9: каждый endpoint — метод, URL, назначение, параметры, доступ, заголовки, Request/Response Body, коды, ошибки | Документированы все endpoint с реальными примерами | `docs/API.md`, раздел в `README.md` |
| ТЗ 4.2: README — установка Node.js и PostgreSQL, .env, Prisma, запуск, тестирование CRUD, получение JWT, проверка прав user/admin | Все разделы, примеры curl | `README.md` |
| ТЗ 4.3: GitHub содержит исходники, README, ER; без .env, паролей, токенов, node_modules | Файл `.gitignore`; в .env.example — только заглушки | `.gitignore`, `server/.env.example` |
| МР 3.10: заголовок `Authorization: Bearer <accessToken>` в примерах | Показан в README и API.md | `README.md`, `docs/API.md` |
| ТЗ 5.1, МР 2.7: согласование ER, маршрутов, матрицы прав до реализации | Подготовлены документы | `docs/ER-diagram.md`, `docs/API.md`, `docs/access-matrix.md` |
| ТЗ 6.1, МР 3.15: допы (frontend, Jest, Supertest, Docker, Helmet, rate limit) не заменяют обязательное | Добавлены как дополнения | `client/`, `server/tests`, `docker-compose.yml`, `app.js` |
| ТЗ 7.2, МР 4.5: демонстрация CRUD, связанной выборки, регистрации/входа, 401, 403, действий admin | Сценарий описан в README и defense-guide; покрыт тестами | `README.md` (раздел «Проверка прав»), `docs/defense-guide.md` |
| МР 3.2: пояснительная записка ≥ 25 страниц, главы 1–2, титул, содержание, введение, заключение, источники | **Не входит в код проекта.** Подготовлен план с привязкой материалов | `docs/explanatory-note-outline.md` |
| МР 4.3: доклад 5–7 минут, презентация ≤ 15 слайдов | **Не создавались** (вне ТЗ проекта); тезисы доклада в defense-guide | `docs/defense-guide.md` |
| МР 5.2: существенные недостатки (нет PostgreSQL/связей/CRUD/JWT/ролей, открытые пароли, самоназначение admin, нет документации/ER, секреты в репозитории) | Каждый пункт закрыт и проверен тестами | `server/tests/auth.test.js`, `access.test.js` |

## Выявленные противоречия и решения

1. **Тема работы.** МР рекомендуют формулировку «Разработка REST API для …»; в задании студента иная. Это рекомендация, не запрет; приоритет у документов колледжа — предложен вариант названия, согласовать с преподавателем.
2. **Сущности.** Рекомендуется 3–5 включая User — используем ровно 5, поэтому отдельную таблицу «история подбора» не вводили: историей считаются сохранённые сборки.
3. **Frontend и Chart.js.** Документы колледжа называют frontend дополнительным заданием, а серверное приложение — обязательным; приоритет отдан backend, frontend реализован сверху.
4. **Версии.** Документы не фиксируют версии. Использован Prisma 7 (текущая стабильная) → нужен Node.js ≥ 20.19.
5. **Хеширование.** МР приводят Argon2id как пример; выбран Argon2id (разрешён и заданием студента).
6. **403 при чужой сборке.** Документы требуют 403 при недостатке прав — используется именно он (а не 404).
