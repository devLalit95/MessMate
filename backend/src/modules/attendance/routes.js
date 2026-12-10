import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import {
  cancelAttendance,
  correctAttendance,
  getOwnAttendance,
  listAttendance,
  markAttendance,
} from './controller.js';
import {
  correctAttendanceSchema,
  listAttendanceQuerySchema,
  markAttendanceSchema,
} from './validation.js';

const router = Router();

router.use(authenticate);
router.get(
  '/me',
  authorize('resident'),
  validateQuery(listAttendanceQuerySchema),
  getOwnAttendance,
);
router.post(
  '/meals/:mealId',
  authorize('resident'),
  validateRequest(markAttendanceSchema),
  markAttendance,
);
router.delete('/meals/:mealId', authorize('resident'), cancelAttendance);
router.get(
  '/',
  authorize('admin'),
  validateQuery(listAttendanceQuerySchema),
  listAttendance,
);
router.patch(
  '/:attendanceId',
  authorize('admin'),
  validateRequest(correctAttendanceSchema),
  correctAttendance,
);

export default router;
