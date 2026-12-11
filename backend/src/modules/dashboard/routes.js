import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import AppError from '../../utils/AppError.js';
import { dashboard, report } from './controller.js';
import { dashboardQuerySchema, reportQuerySchema, reportTypeSchema } from './validation.js';

const router = Router();
router.use(authenticate, authorize('admin'));
router.get('/', validateQuery(dashboardQuerySchema), dashboard);
router.get('/reports/:reportType', (req, _res, next) => {
  if (!reportTypeSchema.safeParse(req.params.reportType).success) {
    return next(new AppError('Unknown report type', 400));
  }
  return next();
}, validateQuery(reportQuerySchema), report);
export default router;
