import jwt from 'jsonwebtoken';
import env from '../config/env.js';
import User from '../modules/auth/model.js';
import RefreshSession from '../modules/auth/refreshSession.model.js';
import AppError from '../utils/AppError.js';
import asyncHandler from '../utils/asyncHandler.js';

const authenticate = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.messmate_access;
  if (!token) {
    throw new AppError('Authentication required', 401);
  }

  let claims;
  try {
    claims = jwt.verify(token, env.jwtAccessSecret);
  } catch {
    throw new AppError('Authentication required', 401);
  }

  if (
    typeof claims !== 'object' ||
    typeof claims.sub !== 'string' ||
    typeof claims.sid !== 'string' ||
    typeof claims.ver !== 'number'
  ) {
    throw new AppError('Authentication required', 401);
  }

  const [user, session] = await Promise.all([
    User.findById(claims.sub).select('+authVersion'),
    RefreshSession.exists({
      _id: claims.sid,
      user: claims.sub,
      expiresAt: { $gt: new Date() },
    }),
  ]);

  if (
    !user ||
    user.status !== 'ACTIVE' ||
    user.authVersion !== claims.ver ||
    !session
  ) {
    throw new AppError('Authentication required', 401);
  }

  req.user = user;
  req.authSessionId = claims.sid;
  const passwordChangePaths = new Set(['/me', '/change-password']);
  if (
    user.mustChangePassword &&
    !(
      req.baseUrl === '/api/v1/auth' &&
      passwordChangePaths.has(req.path) &&
      (req.path !== '/change-password' || req.method === 'POST')
    )
  ) {
    throw new AppError(
      'Change your temporary password to continue',
      403,
      [],
      'PASSWORD_CHANGE_REQUIRED',
    );
  }
  return next();
});

export default authenticate;
