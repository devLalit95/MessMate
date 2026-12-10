import { Router } from 'express';
import multer from 'multer';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs';
import AppError from '../../utils/AppError.js';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import * as controller from './controller.js';
import { expenseUploadDirectory } from './service.js';
import {
  createCategorySchema,
  createExpenseSchema,
  listExpensesQuerySchema,
  monthlyExpenseReportQuerySchema,
  recordExpensePaymentSchema,
  updateExpenseSchema,
} from './validation.js';

const router = Router();
const allowedTypes = new Map([
  ['application/pdf', '.pdf'],
  ['image/jpeg', '.jpg'],
  ['image/png', '.png'],
]);

const receiptUpload = multer({
  storage: multer.diskStorage({
    destination(_req, _file, callback) {
      mkdir(expenseUploadDirectory, { recursive: true }, (error) => {
        callback(error, expenseUploadDirectory);
      });
    },
    filename(_req, file, callback) {
      callback(null, `${randomUUID()}${allowedTypes.get(file.mimetype) || ''}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_req, file, callback) {
    if (!allowedTypes.has(file.mimetype)) {
      callback(new AppError('Only PDF, JPEG, or PNG receipts are allowed', 400));
      return;
    }
    callback(null, true);
  },
});

function uploadSingleReceipt(req, res, next) {
  receiptUpload.single('receipt')(req, res, (error) => {
    if (error) {
      controller.handleUploadError(error, req, res, next);
      return;
    }
    next();
  });
}

router.use(authenticate, authorize('admin'));
router.get('/categories', controller.listCategories);
router.post(
  '/categories',
  validateRequest(createCategorySchema),
  controller.createCategory,
);
router.get(
  '/reports/monthly',
  validateQuery(monthlyExpenseReportQuerySchema),
  controller.monthlyReport,
);
router.get(
  '/',
  validateQuery(listExpensesQuerySchema),
  controller.listExpenses,
);
router.post('/', validateRequest(createExpenseSchema), controller.createExpense);
router.get('/:expenseId', controller.getExpense);
router.patch(
  '/:expenseId',
  validateRequest(updateExpenseSchema),
  controller.updateExpense,
);
router.get('/:expenseId/payments', controller.listExpensePayments);
router.post(
  '/:expenseId/payments',
  validateRequest(recordExpensePaymentSchema),
  controller.recordExpensePayment,
);
router.post(
  '/:expenseId/receipt',
  uploadSingleReceipt,
  controller.uploadReceipt,
);
router.get('/:expenseId/receipt', controller.downloadReceipt);
router.delete('/:expenseId/receipt', controller.deleteReceipt);

export default router;
