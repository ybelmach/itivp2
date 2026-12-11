const { UniqueConstraintError, ValidationError } = require('sequelize');
const { logger, requestContext } = require('../utils/logger');

function errorHandler(err, req, res, next) {
  let status = err.status || err.statusCode || 500;
  let message = err.message;
  let details = err.details;

  if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'Некорректный JSON в теле запроса';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'Тело запроса слишком большое (максимум 10 КБ)';
  }

  if (err instanceof UniqueConstraintError) {
    status = 409;
    message = 'Запись с такими данными уже существует';
    details = undefined;
  } else if (err instanceof ValidationError) {
    status = 400;
    message = 'Ошибка валидации данных';
    details = err.errors.map((e) => `${e.path}: ${e.message}`);
  }

  if (status >= 500) {
    logger.error('unhandled_error', { error: err, ...requestContext(req) });
    message = 'Внутренняя ошибка сервера';
    details = undefined;
  }

  const error = { status, message };
  if (details) error.details = details;

  res.status(status).json({ error });
}

module.exports = errorHandler;
