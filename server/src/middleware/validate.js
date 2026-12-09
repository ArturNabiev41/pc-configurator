// Универсальная проверка body / query / params через Zod. Результат кладётся в req.validated.
export const validate = (schemas) => (req, _res, next) => {
  try {
    req.validated = req.validated || {};
    for (const part of ['params', 'query', 'body']) {
      if (schemas[part]) req.validated[part] = schemas[part].parse(req[part] ?? {});
    }
    next();
  } catch (err) {
    next(err);
  }
};
