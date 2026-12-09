import env from '../../config/env.js';
import asyncHandler from '../../utils/asyncHandler.js';
import * as authService from './service.js';

const ACCESS_COOKIE = 'messmate_access';
const REFRESH_COOKIE = 'messmate_refresh';
const REFRESH_COOKIE_PATH = '/api/v1/auth';

function cookieOptions(path, maxAge) {
  return {
    httpOnly: true,
    secure: env.nodeEnv === 'production',
    sameSite: 'strict',
    path,
    maxAge,
  };
}

function maxAgeFor(token) {
  const payload = JSON.parse(
    Buffer.from(token.split('.')[1], 'base64url').toString('utf8'),
  );
  return Math.max(0, payload.exp * 1000 - Date.now());
}

function setAuthCookies(res, tokens) {
  res.cookie(ACCESS_COOKIE, tokens.accessToken, {
    ...cookieOptions('/', maxAgeFor(tokens.accessToken)),
  });
  res.cookie(
    REFRESH_COOKIE,
    tokens.refreshToken,
    cookieOptions(REFRESH_COOKIE_PATH, maxAgeFor(tokens.refreshToken)),
  );
}

function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, cookieOptions('/', 0));
  res.clearCookie(REFRESH_COOKIE, cookieOptions(REFRESH_COOKIE_PATH, 0));
}

function success(res, message, data, status = 200) {
  return res.status(status).json({
    success: true,
    message,
    data,
    meta: null,
  });
}

export const register = asyncHandler(async (req, res) => {
  const user = await authService.registerResident(req.body);
  return success(
    res,
    'Registration submitted for admin approval',
    { user },
    201,
  );
});

export const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body.email, req.body.password);
  setAuthCookies(res, result.tokens);
  return success(res, 'Logged in successfully', { user: result.user });
});

export const refresh = asyncHandler(async (req, res) => {
  const result = await authService.refreshSession(req.cookies?.[REFRESH_COOKIE]);
  setAuthCookies(res, result.tokens);
  return success(res, 'Session refreshed', { user: result.user });
});

export const logout = asyncHandler(async (req, res) => {
  await authService.logout(req.cookies?.[REFRESH_COOKIE]);
  clearAuthCookies(res);
  return success(res, 'Logged out successfully', null);
});

export const me = asyncHandler(async (req, res) =>
  success(res, 'Current user', {
    user: {
      id: req.user.id,
      fullName: req.user.fullName,
      email: req.user.email,
      phone: req.user.phone,
      role: req.user.role,
      status: req.user.status,
      mustChangePassword: req.user.mustChangePassword,
    },
  }),
);

export const changePassword = asyncHandler(async (req, res) => {
  const result = await authService.changePassword(
    req.user.id,
    req.body.currentPassword,
    req.body.newPassword,
  );
  setAuthCookies(res, result.tokens);
  return success(res, 'Password changed successfully', { user: result.user });
});

export const pendingRegistrations = asyncHandler(async (req, res) => {
  const registrations = await authService.getPendingRegistrations();
  return success(res, 'Pending registrations', { registrations });
});

export const approveRegistration = asyncHandler(async (req, res) => {
  const user = await authService.approveRegistration(req.params.userId);
  return success(res, 'Resident registration approved', { user });
});

export const updateResidentStatus = asyncHandler(async (req, res) => {
  const user = await authService.setResidentStatus(
    req.params.userId,
    req.body.status,
  );
  return success(res, 'Resident status updated', { user });
});

export const forgotPassword = asyncHandler(async (req, res) => {
  const result = await authService.createPasswordReset(req.body.email);
  const data = { accepted: result.accepted };
  if (result.resetToken) {
    data.resetToken = result.resetToken;
  }
  return success(
    res,
    'If the account exists, password reset instructions are available',
    data,
  );
});

export const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body.token, req.body.password);
  return success(res, 'Password reset successfully', null);
});
