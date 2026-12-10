import { Router } from 'express';
import authenticate from '../../middleware/authenticate.js';
import authorize from '../../middleware/authorize.js';
import validateQuery from '../../middleware/validateQuery.js';
import validateRequest from '../../middleware/validateRequest.js';
import {
  createMeal,
  getMeal,
  listMeals,
  updateMeal,
} from './controller.js';
import {
  createMealSchema,
  listMealsQuerySchema,
  updateMealSchema,
} from './validation.js';

const router = Router();

router.use(authenticate);
router.get(
  '/',
  authorize('admin', 'resident'),
  validateQuery(listMealsQuerySchema),
  listMeals,
);
router.get('/:mealId', authorize('admin', 'resident'), getMeal);
router.post('/', authorize('admin'), validateRequest(createMealSchema), createMeal);
router.patch(
  '/:mealId',
  authorize('admin'),
  validateRequest(updateMealSchema),
  updateMeal,
);

export default router;
