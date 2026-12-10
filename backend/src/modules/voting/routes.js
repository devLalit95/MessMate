import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import * as controller from './controller.js';
import {
  castVoteSchema,
  createFeedbackSchema,
  createPollSchema,
  listFeedbackQuerySchema,
  listPollsQuerySchema,
  updatePollSchema,
} from './validation.js';

const router = Router();

router.use(authenticate);

router.post(
  '/polls',
  authorize('admin'),
  validateRequest(createPollSchema),
  controller.createPoll,
);
router.get(
  '/polls',
  validateQuery(listPollsQuerySchema),
  controller.listPolls,
);
router.patch(
  '/polls/:pollId',
  authorize('admin'),
  validateRequest(updatePollSchema),
  controller.updatePoll,
);
router.patch(
  '/polls/:pollId/publish-results',
  authorize('admin'),
  controller.publishPollResults,
);
router.post(
  '/polls/:pollId/vote',
  authorize('resident'),
  validateRequest(castVoteSchema),
  controller.castVote,
);

router.post(
  '/feedback',
  authorize('resident'),
  validateRequest(createFeedbackSchema),
  controller.submitFeedback,
);
router.get(
  '/feedback/me',
  authorize('resident'),
  validateQuery(listFeedbackQuerySchema),
  controller.listOwnFeedback,
);
router.get(
  '/feedback',
  authorize('admin'),
  validateQuery(listFeedbackQuerySchema),
  controller.listFeedback,
);

export default router;
