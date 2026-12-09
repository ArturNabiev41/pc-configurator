import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/category.service.js';

export const list = asyncHandler(async (_req, res) => res.json({ data: await service.list() }));
export const getById = asyncHandler(async (req, res) => res.json({ data: await service.getById(req.validated.params.id) }));
export const create = asyncHandler(async (req, res) => res.status(201).json({ data: await service.create(req.validated.body) }));
export const update = asyncHandler(async (req, res) => res.json({ data: await service.update(req.validated.params.id, req.validated.body) }));
export const remove = asyncHandler(async (req, res) => {
  await service.remove(req.validated.params.id);
  res.json({ message: 'Категория удалена' });
});
