import { Router } from 'express';
import authRoutes from './auth.routes.js';
import categoryRoutes from './category.routes.js';
import componentRoutes from './component.routes.js';
import buildRoutes from './build.routes.js';
import configuratorRoutes from './configurator.routes.js';
import adminRoutes from './admin.routes.js';
import * as admin from '../controllers/admin.controller.js';

const router = Router();
router.get('/health', (_req, res) => res.json({ status: 'ok' }));
router.get('/stats', admin.publicStats); // публичная статистика для главной
router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/components', componentRoutes);
router.use('/builds', buildRoutes);
router.use('/configurator', configuratorRoutes);
router.use('/admin', adminRoutes);
export default router;
