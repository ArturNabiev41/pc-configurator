import { Router } from 'express';
import * as c from '../controllers/build.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { idParam } from '../validators/common.js';
import { compareBody, createBuildBody, listBuildsQuery, updateBuildBody } from '../validators/build.validators.js';

const router = Router();
router.use(requireAuth); // все маршруты сборок требуют JWT

router.get('/', validate({ query: listBuildsQuery }), c.list);
router.post('/compare', validate({ body: compareBody }), c.compare); // до '/:id'
router.get('/:id', validate({ params: idParam }), c.getById);
router.post('/', validate({ body: createBuildBody }), c.create);
router.patch('/:id', validate({ params: idParam, body: updateBuildBody }), c.update);
router.delete('/:id', validate({ params: idParam }), c.remove);
export default router;
