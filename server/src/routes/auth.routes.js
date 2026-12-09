import { Router } from 'express';
import * as c from '../controllers/auth.controller.js';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { loginBody, registerBody } from '../validators/auth.validators.js';

const router = Router();
router.post('/register', authLimiter, validate({ body: registerBody }), c.register);
router.post('/login', authLimiter, validate({ body: loginBody }), c.login);
router.get('/me', requireAuth, c.me);
export default router;
