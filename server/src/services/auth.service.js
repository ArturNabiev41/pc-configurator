import argon2 from 'argon2';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { prisma } from '../config/prisma.js';
import { AppError, unauthorized } from '../utils/errors.js';

const hashOptions = { type: argon2.argon2id, memoryCost: env.ARGON2_MEMORY_COST, timeCost: env.ARGON2_TIME_COST, parallelism: 1 };

export const hashPassword = (password) => argon2.hash(password, hashOptions);

// Публичное представление пользователя: passwordHash НИКОГДА не возвращается
export const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt });

export function signToken(user) {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, {
    algorithm: 'HS256',
    subject: String(user.id),
    expiresIn: env.JWT_EXPIRES_IN,
  });
}

export async function register({ name, email, password }) {
  const exists = await prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (exists) throw new AppError(409, 'EMAIL_TAKEN', 'Пользователь с таким email уже зарегистрирован');
  const passwordHash = await hashPassword(password);
  // Роль не передаётся из запроса: действует значение по умолчанию user
  const user = await prisma.user.create({ data: { name, email, passwordHash } });
  return { user: publicUser(user), accessToken: signToken(user) };
}

let dummyHashPromise;
export async function login({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    // Выравниваем время ответа, чтобы нельзя было определить, существует ли email
    dummyHashPromise ??= hashPassword('dummy-password-for-timing');
    await argon2.verify(await dummyHashPromise, password).catch(() => false);
    throw unauthorized('Неверный email или пароль');
  }
  const ok = await argon2.verify(user.passwordHash, password).catch(() => false);
  if (!ok) throw unauthorized('Неверный email или пароль');
  return { user: publicUser(user), accessToken: signToken(user) };
}

export async function getProfile(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: { _count: { select: { builds: true } } },
  });
  if (!user) throw unauthorized();
  return { ...publicUser(user), buildsCount: user._count.builds };
}
