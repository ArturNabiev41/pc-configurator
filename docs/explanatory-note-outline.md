# План пояснительной записки (МР 3.2, не менее 25 страниц без приложений)

Записка по требованиям колледжа — отдельный документ (Word). Здесь — структура и откуда брать материал.

| Раздел | Объём | Материал из проекта |
|---|---|---|
| Титульный лист (Приложение 1 МР) | 1 | Данные студента, преподавателя, тема |
| Содержание | 1 | — |
| Введение: актуальность, цель, задачи, объект, предмет, технологии, результат | 1 | `docs/technical-specification.md`, README (разделы «Актуальность», «Цель и задачи») |
| Глава 1.1 Анализ предметной области, пользователи, сценарии, требования | ~3 | README, `technical-specification.md` |
| Глава 1.2 Проектирование БД, ER-диаграмма, PK/FK, кратности | ~3 | `docs/ER-diagram.md`, `docs/er-diagram.png` |
| Глава 1.3 Проектирование REST API | ~2 | `docs/API.md` |
| Глава 1.4 Матрица доступа guest/user/admin, правила JWT | ~1 | `docs/access-matrix.md` |
| Глава 1.5 Обоснование Node.js, Express, Prisma, PostgreSQL, слоёв | ~1 | `docs/architecture.md` |
| Глава 2.1 Структура проекта, схема Route→Controller→Service→Prisma→PostgreSQL | ~2 | `docs/architecture.md` |
| Глава 2.2 Prisma Schema, миграции, FK, связанные запросы | ~2 | `schema.prisma`, `component.service.js` |
| Глава 2.3 Маршруты, CRUD, JSON | ~2 | `routes/`, `controllers/` |
| Глава 2.4 Регистрация, Argon2id, login, JWT, requireAuth/requireRole | ~2 | `auth.service.js`, `middleware/auth.js` |
| Глава 2.5 Валидация и ошибки (400/401/403/404/409/500) | ~1 | `validators/`, `errorHandler.js` |
| Глава 2.6 Алгоритм подбора и оценка производительности | ~2 | `configurator.service.js`, `docs/performance-formula.md` |
| Глава 2.7 Тестирование (скриншот прогона `npm test`, сценарии) | ~2 | `server/tests/` (93 теста) |
| Глава 2.8 README, GitHub, .env.example, запуск на другом компьютере | ~1 | `README.md` |
| Заключение (результаты, ограничения, развитие) | 2 | Ограничения: демо-данные, упрощённые правила совместимости |
| Список источников | — | Документация Node.js, Express, Prisma, PostgreSQL, JWT (RFC 7519), Zod, Jest, Supertest, OWASP Password Storage |
| Приложения | — | ER, матрица доступа, скриншоты, фрагменты кода |
