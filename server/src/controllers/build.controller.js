import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/build.service.js';

export const list = asyncHandler(async (req, res) => res.json(await service.list(req.user, req.validated.query)));
export const getById = asyncHandler(async (req, res) => res.json({ data: await service.getById(req.validated.params.id, req.user) }));
export const create = asyncHandler(async (req, res) => res.status(201).json({ data: await service.create(req.user.id, req.validated.body) }));
export const update = asyncHandler(async (req, res) => res.json({ data: await service.update(req.validated.params.id, req.user, req.validated.body) }));
export const remove = asyncHandler(async (req, res) => {
  await service.remove(req.validated.params.id, req.user);
  res.json({ message: 'Сборка удалена' });
});
export const compare = asyncHandler(async (req, res) => res.json({ data: await service.compare(req.user, req.validated.body.buildIds) }));
