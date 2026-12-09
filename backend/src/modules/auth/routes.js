import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateRequest from '../../middleware/validateRequest.js';
import env from '../../config/env.js';
import {
  forgotPasswordSchema,
  changePasswordSchema,
  loginSchema,
  registerSchema,
  residentStatusSchema,
  resetPasswordSchema,
} from './validation.js';
import {
  approveRegistration,
  changePassword,
  forgotPassword,
  login,
  logout,
  me,
  pendingRegistrations,
  refresh,
  register,
  resetPassword,
  updateResidentStatus,
} from './controller.js';

const router = Router();
const createAuthRateLimit = (productionLimit = 5) =>
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: env.nodeEnv === 'test' ? 100 : productionLimit,
    standardHeaders: true,
    legacyHeaders: false,
    handler(req, res) {
      return res.status(429).json({
        success: false,
        message: 'Too many requests; try again later',
        errors: [],
      });
    },
  });

const registerRateLimit = createAuthRateLimit();
const loginRateLimit = createAuthRateLimit();
const refreshRateLimit = createAuthRateLimit(30);
const passwordRequestRateLimit = createAuthRateLimit();
const passwordResetRateLimit = createAuthRateLimit();

router.post('/register', registerRateLimit, validateRequest(registerSchema), register);
router.post('/login', loginRateLimit, validateRequest(loginSchema), login);
router.post('/refresh', refreshRateLimit, refresh);
router.post('/logout', logout);
router.get('/me', authenticate, me);
router.post(
  '/change-password',
  authenticate,
  validateRequest(changePasswordSchema),
  changePassword,
);
router.post(
  '/forgot-password',
  passwordRequestRateLimit,
  validateRequest(forgotPasswordSchema),
  forgotPassword,
);
router.post(
  '/reset-password',
  passwordResetRateLimit,
  validateRequest(resetPasswordSchema),
  resetPassword,
);
router.get(
  '/registrations',
  authenticate,
  authorize('admin'),
  pendingRegistrations,
);
router.patch(
  '/registrations/:userId/approve',
  authenticate,
  authorize('admin'),
  approveRegistration,
);
router.patch(
  '/residents/:userId/status',
  authenticate,
  authorize('admin'),
  validateRequest(residentStatusSchema),
  updateResidentStatus,
);

export default router;
