import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import * as controller from './controller.js';
import {
  createAnnouncementSchema,
  listAnnouncementsQuerySchema,
  listNotificationsQuerySchema,
  notifyPaymentDuesSchema,
} from './validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/announcements',
  authorize('admin'),
  validateRequest(createAnnouncementSchema),
  controller.publishAnnouncement,
);
router.get(
  '/announcements',
  validateQuery(listAnnouncementsQuerySchema),
  controller.listAnnouncements,
);

router.post(
  '/payment-dues',
  authorize('admin'),
  validateRequest(notifyPaymentDuesSchema),
  controller.notifyPaymentDues,
);

router.get(
  '/me',
  authorize('resident'),
  validateQuery(listNotificationsQuerySchema),
  controller.listOwnNotifications,
);
router.patch(
  '/me/read-all',
  authorize('resident'),
  controller.markAllAsRead,
);
router.patch(
  '/:notificationId/read',
  authorize('resident'),
  controller.markAsRead,
);

router.get(
  '/',
  authorize('admin'),
  validateQuery(listNotificationsQuerySchema),
  controller.listAdminNotifications,
);

export default router;
