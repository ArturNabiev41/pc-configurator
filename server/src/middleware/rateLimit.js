import rateLimit from 'express-rate-limit';
import { isTest } from '../config/env.js';

// Ограничение частоты запросов к /auth (защита от перебора паролей)
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => isTest,
  message: { error: { code: 'TOO_MANY_REQUESTS', message: 'Слишком много попыток, повторите позже' } },
});
