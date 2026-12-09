import { asyncHandler } from '../utils/asyncHandler.js';
import * as service from '../services/component.service.js';

export const list = asyncHandler(async (req, res) => res.json(await service.list(req.validated.query)));
export const getById = asyncHandler(async (req, res) => res.json({ data: await service.getById(req.validated.params.id) }));
export const manufacturers = asyncHandler(async (req, res) => res.json({ data: await service.manufacturers(req.query.category) }));
export const popular = asyncHandler(async (req, res) => res.json({ data: await service.popular(req.validated.query.limit) }));
export const create = asyncHandler(async (req, res) => res.status(201).json({ data: await service.create(req.validated.body) }));
export const update = asyncHandler(async (req, res) => res.json({ data: await service.update(req.validated.params.id, req.validated.body) }));
export const remove = asyncHandler(async (req, res) => {
  await service.remove(req.validated.params.id);
  res.json({ message: 'Комплектующее удалено' });
});
