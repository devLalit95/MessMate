import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import * as controller from './controller.js';
import {
  createGuestMealSchema,
  dailyCountsQuerySchema,
  guestMealReportQuerySchema,
  listGuestMealsQuerySchema,
  rejectGuestMealSchema,
  updateGuestMealConfigSchema,
} from './validation.js';

const router = Router();

router.use(authenticate);

router.get('/config', controller.getConfig);
router.put(
  '/config',
  authorize('admin'),
  validateRequest(updateGuestMealConfigSchema),
  controller.updateConfig,
);

router.post(
  '/',
  authorize('resident'),
  validateRequest(createGuestMealSchema),
  controller.createGuestMeal,
);
router.get(
  '/me',
  authorize('resident'),
  validateQuery(listGuestMealsQuerySchema),
  controller.listOwnGuestMeals,
);
router.patch(
  '/:guestMealId/cancel',
  authorize('resident'),
  controller.cancelGuestMeal,
);

router.get(
  '/daily-counts',
  authorize('admin'),
  validateQuery(dailyCountsQuerySchema),
  controller.getDailyCounts,
);
router.get(
  '/reports',
  authorize('admin'),
  validateQuery(guestMealReportQuerySchema),
  controller.getReport,
);
router.get(
  '/',
  authorize('admin'),
  validateQuery(listGuestMealsQuerySchema),
  controller.listGuestMeals,
);
router.patch(
  '/:guestMealId/approve',
  authorize('admin'),
  controller.approveGuestMeal,
);
router.patch(
  '/:guestMealId/reject',
  authorize('admin'),
  validateRequest(rejectGuestMealSchema),
  controller.rejectGuestMeal,
);

export default router;
