import { Router } from 'express';
import * as c from '../controllers/component.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam } from '../validators/common.js';
import { createComponentBody, listComponentsQuery, popularQuery, updateComponentBody } from '../validators/component.validators.js';

const router = Router();
const admin = [requireAuth, requireRole('admin')];

router.get('/', validate({ query: listComponentsQuery }), c.list);
// Статические маршруты — до '/:id'
router.get('/manufacturers', c.manufacturers);
router.get('/popular', validate({ query: popularQuery }), c.popular);
router.get('/:id', validate({ params: idParam }), c.getById);
router.post('/', ...admin, validate({ body: createComponentBody }), c.create);
router.patch('/:id', ...admin, validate({ params: idParam, body: updateComponentBody }), c.update);
router.delete('/:id', ...admin, validate({ params: idParam }), c.remove);
export default router;
