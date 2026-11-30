const ApiError = require('../utils/apiError');

module.exports = (schema, source = 'body') => (req, res, next) => {
  const { value, error } = schema.validate(req[source] ?? {}, {
    abortEarly: false,
    stripUnknown: true
  });

  if (error) {
    next(new ApiError(422, 'Validation failed.', error.details.map((item) => item.message)));
    return;
  }

  req[source] = value;
  next();
};
