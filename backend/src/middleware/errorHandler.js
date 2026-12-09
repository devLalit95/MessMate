import env from '../config/env.js';
import logger from '../utils/logger.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    errors: [],
  });
}

export function errorHandler(error, req, res, _next) {
  const statusCode = error.statusCode || 500;

  logger.error(error.message, {
    method: req.method,
    path: req.originalUrl,
    statusCode,
    ...(env.nodeEnv === 'development' && error.stack ? { stack: error.stack } : {}),
  });

  res.status(statusCode).json({
    success: false,
    message: statusCode === 500 ? 'Internal server error' : error.message,
    ...(error.code ? { code: error.code } : {}),
    errors: env.nodeEnv === 'development' ? error.errors || [] : [],
  });
}
