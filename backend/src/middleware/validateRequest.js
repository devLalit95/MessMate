import AppError from '../utils/AppError.js';

function validateRequest(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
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

    req.body = result.data;
    return next();
  };
}

export default validateRequest;
