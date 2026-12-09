import { Router } from 'express';
import * as c from '../controllers/category.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { idParam } from '../validators/common.js';
import { createCategoryBody, updateCategoryBody } from '../validators/category.validators.js';

const router = Router();
const admin = [requireAuth, requireRole('admin')];

router.get('/', c.list);
router.get('/:id', validate({ params: idParam }), c.getById);
router.post('/', ...admin, validate({ body: createCategoryBody }), c.create);
router.patch('/:id', ...admin, validate({ params: idParam, body: updateCategoryBody }), c.update);
router.delete('/:id', ...admin, validate({ params: idParam }), c.remove);
export default router;
