import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/admin.service.js';

export const stats = asyncHandler(async (_req, res) => res.json({ data: await service.adminStats() }));
export const users = asyncHandler(async (req, res) => res.json(await service.listUsers(req.validated.query)));
export const publicStats = asyncHandler(async (_req, res) => res.json({ data: await service.publicStats() }));
