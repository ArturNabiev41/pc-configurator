// Единый класс ошибок приложения. Обрабатывается в middleware/errorHandler.js
export class AppError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (message, details, code = 'BAD_REQUEST') => new AppError(400, code, message, details);
export const unauthorized = (message = 'Требуется авторизация') => new AppError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'Недостаточно прав для выполнения операции') => new AppError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Ресурс не найден') => new AppError(404, 'NOT_FOUND', message);
export const conflict = (message, details) => new AppError(409, 'CONFLICT', message, details);
