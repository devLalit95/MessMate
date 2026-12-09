import AppError from '../utils/AppError.js';

function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      return next(
        new AppError(
          'Validation failed',
          400,
          result.error.issues.map((issue) => ({
            path: issue.path.join('.'),
            message: issue.message,
          })),
        ),
      );
    }

    req.validatedQuery = result.data;
    return next();
  };
}

export default validateQuery;
