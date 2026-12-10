import { Router } from 'express';
import multer from 'multer';
import AppError from '../../utils/AppError.js';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import * as controller from './controller.js';
import {
  complaintFeedbackSchema,
  createComplaintSchema,
  listComplaintsQuerySchema,
  updateComplaintSchema,
} from './validation.js';

const router = Router();
const allowedImageTypes = new Set(['image/jpeg', 'image/png', 'image/webp']);

const uploadImages = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter(_req, file, callback) {
    if (!allowedImageTypes.has(file.mimetype)) {
      callback(new AppError('Only JPEG, PNG, or WebP images are allowed', 400));
      return;
    }
    callback(null, true);
  },
});

function parseComplaintImages(req, res, next) {
  uploadImages.array('images', 5)(req, res, (error) => {
    if (error) {
      controller.handleUploadError(error, req, res, next);
      return;
    }
    next();
  });
}

router.use(authenticate);
router.post(
  '/',
  authorize('resident'),
  parseComplaintImages,
  validateRequest(createComplaintSchema),
  controller.createComplaint,
);
router.get(
  '/me',
  authorize('resident'),
  validateQuery(listComplaintsQuerySchema),
  controller.listOwnComplaints,
);
router.get(
  '/',
  authorize('admin'),
  validateQuery(listComplaintsQuerySchema),
  controller.listComplaints,
);
router.get('/:complaintId/images/:imageId', controller.downloadComplaintImage);
router.get('/:complaintId', controller.getComplaint);
router.patch(
  '/:complaintId',
  authorize('admin'),
  validateRequest(updateComplaintSchema),
  controller.updateComplaint,
);
router.post(
  '/:complaintId/feedback',
  authorize('resident'),
  validateRequest(complaintFeedbackSchema),
  controller.submitFeedback,
);

export default router;
