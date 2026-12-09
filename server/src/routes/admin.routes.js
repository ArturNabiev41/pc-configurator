import { Router } from 'express';
import * as c from '../controllers/admin.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { paginationQuery } from '../validators/common.js';
import { z } from 'zod';

const router = Router();
router.use(requireAuth, requireRole('admin'));
router.get('/stats', c.stats);
router.get('/users', validate({ query: z.object({ ...paginationQuery, limit: paginationQuery.limit.default(20) }) }), c.users);
export default router;
