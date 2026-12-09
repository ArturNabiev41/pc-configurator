import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { forbidden, unauthorized } from '../utils/errors.js';
import { asyncHandler } from '../utils/asyncHandler.js';

function extractToken(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  return scheme === 'Bearer' && token ? token : null;
}

async function loadUserFromToken(token) {
  // Алгоритм зафиксирован — защита от подмены alg (например, "none")
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: ['HS256'] });
  const userId = Number(payload.sub);
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user) throw unauthorized('Пользователь токена не найден');
  return user; // роль берём из БД, а не из токена
}

// Требует валидный JWT. Кладёт пользователя в req.user (источник истины для userId).
export const requireAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (!token) throw unauthorized('Отсутствует заголовок Authorization: Bearer <accessToken>');
  req.user = await loadUserFromToken(token); // JsonWebTokenError → 401 в errorHandler
  next();
});

// Необязательная авторизация (гость тоже допустим)
export const optionalAuth = asyncHandler(async (req, _res, next) => {
  const token = extractToken(req);
  if (token) {
    try {
      req.user = await loadUserFromToken(token);
    } catch {
      req.user = undefined;
    }
  }
  next();
});

// Проверка роли. Использовать ПОСЛЕ requireAuth.
export const requireRole =
  (...roles) =>
  (req, _res, next) => {
    if (!req.user) return next(unauthorized());
    if (!roles.includes(req.user.role)) return next(forbidden());
    next();
  };
