import { Router } from 'express';
import * as c from '../controllers/configurator.controller.js';
import { validate } from '../middleware/validate.js';
import { checkBody, recommendBody } from '../validators/configurator.validators.js';

const router = Router(); // доступно гостям
router.post('/recommend', validate({ body: recommendBody }), c.recommend);
router.post('/check', validate({ body: checkBody }), c.check);
export default router;
