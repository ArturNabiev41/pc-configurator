import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/configurator.service.js';

export const recommend = asyncHandler(async (req, res) => res.json(await service.recommend(req.validated.body)));
export const check = asyncHandler(async (req, res) => res.json({ data: await service.checkSelection(req.validated.body.componentIds) }));
