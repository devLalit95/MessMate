import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import swaggerUi from 'swagger-ui-express';
import env from './config/env.js';
import { createSwaggerSpec } from './config/swagger.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './modules/auth/routes.js';
import residentRoutes from './modules/residents/routes.js';
import mealRoutes from './modules/meals/routes.js';
import attendanceRoutes from './modules/attendance/routes.js';
import leaveRoutes from './modules/leave/routes.js';
import paymentRoutes from './modules/payments/routes.js';
import expenseRoutes from './modules/expenses/routes.js';
import complaintRoutes from './modules/complaints/routes.js';
import guestMealRoutes from './modules/guest-meals/routes.js';
import votingRoutes from './modules/voting/routes.js';
import notificationRoutes from './modules/notifications/routes.js';
import dashboardRoutes from './modules/dashboard/routes.js';

const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(cors({
  origin: env.clientUrl,
  credentials: true,
}));
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
app.use(cookieParser());
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

app.get('/api/v1/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'MessMate API is healthy',
    data: {
      status: 'ok',
      environment: env.nodeEnv,
    },
    meta: null,
  });
});

app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/residents', residentRoutes);
app.use('/api/v1/meals', mealRoutes);
app.use('/api/v1/attendance', attendanceRoutes);
app.use('/api/v1/leave', leaveRoutes);
app.use('/api/v1/payments', paymentRoutes);
app.use('/api/v1/expenses', expenseRoutes);
app.use('/api/v1/complaints', complaintRoutes);
app.use('/api/v1/guest-meals', guestMealRoutes);
app.use('/api/v1/voting', votingRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/dashboard', dashboardRoutes);
app.use('/api/v1/docs', swaggerUi.serve, swaggerUi.setup(createSwaggerSpec()));
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
