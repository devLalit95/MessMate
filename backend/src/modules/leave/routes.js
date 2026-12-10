import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import {
  approveLeave,
  cancelLeave,
  createLeave,
  listLeaves,
  listOwnLeaves,
  rejectLeave,
} from './controller.js';
import {
  createLeaveSchema,
  listLeaveQuerySchema,
  rejectLeaveSchema,
} from './validation.js';

const router = Router();

router.use(authenticate);
router.post(
  '/',
  authorize('resident'),
  validateRequest(createLeaveSchema),
  createLeave,
);
router.get(
  '/me',
  authorize('resident'),
  validateQuery(listLeaveQuerySchema),
  listOwnLeaves,
);
router.patch(
  '/:leaveId/cancel',
  authorize('resident'),
  cancelLeave,
);
router.get(
  '/',
  authorize('admin'),
  validateQuery(listLeaveQuerySchema),
  listLeaves,
);
router.patch(
  '/:leaveId/approve',
  authorize('admin'),
  approveLeave,
);
router.patch(
  '/:leaveId/reject',
  authorize('admin'),
  validateRequest(rejectLeaveSchema),
  rejectLeave,
);

export default router;
