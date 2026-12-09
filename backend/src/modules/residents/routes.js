import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import {
  createResidentSchema,
  listResidentsQuerySchema,
  residentStatusSchema,
  updateOwnProfileSchema,
  updateResidentSchema,
} from './validation.js';
import {
  createResident,
  getOwnProfile,
  getResident,
  listResidents,
  updateOwnProfile,
  updateResident,
  updateResidentStatus,
} from './controller.js';

const router = Router();

router.use(authenticate);
router.get('/me', authorize('resident'), getOwnProfile);
router.patch(
  '/me',
  authorize('resident'),
  validateRequest(updateOwnProfileSchema),
  updateOwnProfile,
);
router.get(
  '/',
  authorize('admin'),
  validateQuery(listResidentsQuerySchema),
  listResidents,
);
router.post(
  '/',
  authorize('admin'),
  validateRequest(createResidentSchema),
  createResident,
);
router.get('/:residentId', authorize('admin'), getResident);
router.patch(
  '/:residentId/status',
  authorize('admin'),
  validateRequest(residentStatusSchema),
  updateResidentStatus,
);
router.patch(
  '/:residentId',
  authorize('admin'),
  validateRequest(updateResidentSchema),
  updateResident,
);

export default router;
