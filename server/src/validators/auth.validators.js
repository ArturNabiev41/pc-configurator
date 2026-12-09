import { z } from 'zod';

const email = z.email('Некорректный email').max(254).transform((v) => v.trim().toLowerCase());

// Роль в теле запроса не принимается: поле role будет отброшено, пользователь всегда получает роль user
export const registerBody = z.object({
  name: z.string().trim().min(2, 'Имя: минимум 2 символа').max(60),
  email,
  password: z
    .string()
    .min(8, 'Пароль: минимум 8 символов')
    .max(72, 'Пароль: максимум 72 символа')
    .regex(/[A-Za-z]/, 'Пароль должен содержать букву')
    .regex(/[0-9]/, 'Пароль должен содержать цифру'),
});

export const loginBody = z.object({
  email,
  password: z.string().min(1, 'Укажите пароль').max(72),
});
