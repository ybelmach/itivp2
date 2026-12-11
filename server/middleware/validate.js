const HttpError = require('../utils/HttpError');

function validate(schema, source = 'body') {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
      convert: true,
    });
    if (error) {
      const details = error.details.map((d) => `${d.path.join('.')}: ${d.message}`);
      return next(HttpError.badRequest('Ошибка валидации данных', details));
    }
    if (source === 'query') req.validatedQuery = value;
    else req[source] = value;
    next();
  };
}

module.exports = validate;
