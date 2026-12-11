import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import {
  generateBills,
  listBills,
  listOwnBills,
  getOwnBalanceSummary,
  listPayments,
  listOwnPayments,
  downloadReceipt,
  previewBills,
  recordPayment,
} from './controller.js';
import {
  generateBillsSchema,
  listBillsQuerySchema,
  listPaymentsQuerySchema,
  listOwnPaymentsQuerySchema,
  previewBillsSchema,
  recordPaymentSchema,
} from './validation.js';

const router = Router();

router.use(authenticate);
router.get('/me', authorize('resident'), validateQuery(listOwnPaymentsQuerySchema), listOwnPayments);
router.get('/:paymentId/receipt', authorize('admin', 'resident'), downloadReceipt);
router.post(
  '/bills/preview',
  authorize('admin'),
  validateRequest(previewBillsSchema),
  previewBills,
);
router.post(
  '/bills',
  authorize('admin'),
  validateRequest(generateBillsSchema),
  generateBills,
);
router.get(
  '/bills/me/summary',
  authorize('resident'),
  getOwnBalanceSummary,
);
router.get(
  '/bills/me',
  authorize('resident'),
  validateQuery(listBillsQuerySchema),
  listOwnBills,
);
router.get(
  '/bills',
  authorize('admin'),
  validateQuery(listBillsQuerySchema),
  listBills,
);
router.post(
  '/',
  authorize('admin'),
  validateRequest(recordPaymentSchema),
  recordPayment,
);
router.get(
  '/',
  authorize('admin'),
  validateQuery(listPaymentsQuerySchema),
  listPayments,
);

export default router;
