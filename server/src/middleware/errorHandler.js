import { ZodError } from 'zod';
import jwt from 'jsonwebtoken';
import { Prisma } from '../config/prisma.js';
import { AppError } from '../utils/errors.js';
import { isTest } from '../config/env.js';

const body = (code, message, details) => ({ error: { code, message, ...(details ? { details } : {}) } });

export function notFoundHandler(req, res) {
  res.status(404).json(body('NOT_FOUND', `Маршрут ${req.method} ${req.originalUrl} не найден`));
}

// Централизованная обработка ошибок: единый JSON-формат { error: { code, message, details? } }
// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json(body(err.code, err.message, err.details));
  }

  if (err instanceof ZodError) {
    const details = err.issues.map((i) => ({ field: i.path.join('.') || '(body)', message: i.message }));
    return res.status(400).json(body('VALIDATION_ERROR', 'Некорректные данные запроса', details));
  }

  if (err instanceof jwt.TokenExpiredError) {
    return res.status(401).json(body('TOKEN_EXPIRED', 'Срок действия токена истёк'));
  }
  if (err instanceof jwt.JsonWebTokenError || err instanceof jwt.NotBeforeError) {
    return res.status(401).json(body('INVALID_TOKEN', 'Недействительный токен'));
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case 'P2002':
        return res.status(409).json(body('CONFLICT', 'Запись с такими уникальными данными уже существует', { target: err.meta?.target }));
      case 'P2003':
        return res.status(409).json(body('CONFLICT', 'Операция нарушает связи данных (запись используется в других таблицах)'));
      case 'P2025':
        return res.status(404).json(body('NOT_FOUND', 'Запись не найдена'));
      default:
        break;
    }
  }

  if (err.type === 'entity.parse.failed') {
    return res.status(400).json(body('INVALID_JSON', 'Тело запроса содержит некорректный JSON'));
  }
  if (err.type === 'entity.too.large') {
    return res.status(400).json(body('PAYLOAD_TOO_LARGE', 'Тело запроса слишком большое'));
  }

  // Неизвестная ошибка: детали пишем только в лог, клиенту не раскрываем
  if (!isTest) console.error('[500]', err);
  return res.status(500).json(body('INTERNAL_ERROR', 'Внутренняя ошибка сервера'));
}
