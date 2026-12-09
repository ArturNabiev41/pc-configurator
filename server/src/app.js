import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDir = path.resolve(__dirname, '..', '..', 'client');

export function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        useDefaults: true,
        directives: {
          'script-src': ["'self'"],
          'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
          'font-src': ["'self'", 'https://fonts.gstatic.com'],
          'img-src': ["'self'", 'data:'],
          'connect-src': ["'self'"],
        },
      },
    }),
  );
  const corsOrigins = env.CORS_ORIGIN.split(',').map((o) => o.trim().replace(/\/$/, '')).filter(Boolean);
  app.use(cors({ origin: [...corsOrigins, /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/] }));
  app.use(express.json({ limit: '100kb' })); // все запросы и ответы — JSON

  app.use('/api', routes);
  app.use('/api', notFoundHandler); // неизвестный /api/... → JSON 404

  // Клиентская часть (HTML/CSS/JS) раздаётся тем же сервером
  app.use(express.static(clientDir, { extensions: ['html'] }));

  app.use(errorHandler);
  return app;
}
