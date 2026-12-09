import { asyncHandler } from '../utils/asyncHandler.js';
import * as authService from '../services/auth.service.js';

export const register = asyncHandler(async (req, res) => {
  res.status(201).json(await authService.register(req.validated.body));
});

export const login = asyncHandler(async (req, res) => {
  res.status(200).json(await authService.login(req.validated.body));
});

export const me = asyncHandler(async (req, res) => {
  res.status(200).json({ user: await authService.getProfile(req.user.id) });
});
