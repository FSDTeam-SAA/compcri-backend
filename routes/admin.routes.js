import { Router } from 'express';
import { z } from 'zod';
import * as controller from '../controllers/admin.controller.js';
import { adminLogin } from '../controllers/auth.controller.js';
import { authenticate, authorize } from '../middlewares/auth.js';
import { authLimiter } from '../middlewares/rateLimit.js';
import { validate } from '../middlewares/validate.js';
import { loginSchema } from '../schemas/auth.schemas.js';
import { changePasswordSchema } from '../schemas/user.schemas.js';
import * as schemas from '../schemas/admin.schemas.js';

import couponRoutes from './coupon.routes.js';
import * as analytics from '../services/analytics.service.js';
import * as reports from '../services/reports.service.js';
import catchAsync from '../utils/catchAsync.js';
import { sendSuccess } from '../utils/response.js';
import { createRequire } from 'module';

var require = createRequire(import.meta.url);
var module = { exports: {} };

const router = Router();
router.post('/auth/login', authLimiter, validate({ body: loginSchema }), adminLogin);
router.use(authenticate, authorize('ADMIN'));
router.use('/coupons', couponRoutes);
router.get('/dashboard', validate({ query: z.object({ period: z.enum(['week', 'month', 'year']).default('month') }) }), controller.dashboard);
router.get('/users', validate({ query: schemas.usersQuery }), controller.users);
router.get('/users/:id', validate({ params: schemas.userParams }), controller.user);
router.patch('/users/:id/status', validate({ params: schemas.userParams, body: schemas.userStatusBody }), controller.userStatus);
router.delete('/users/:id', validate({ params: schemas.userParams, body: schemas.deleteUserBody }), controller.deleteUser);
router.get('/subscriptions', validate({ query: z.object({ period: z.enum(['week', 'month', 'year']).default('month') }) }), controller.subscriptions);
router.get('/audit-logs', validate({ query: schemas.auditQuery }), controller.audits);
router.get('/audit-logs/actions', catchAsync(async (req, res) => sendSuccess(res, (await controller.auditActionList()).sort())));
router.get('/analytics/usage', validate({ query: schemas.rangeQuery }), catchAsync(async (req, res) => sendSuccess(res, await analytics.usageReport(req.query))));
router.get('/reports/financial', validate({ query: schemas.financialQuery }), catchAsync(async (req, res) => sendSuccess(res, await reports.financialReport(req.query))));
router.get('/reports/transactions', validate({ query: schemas.transactionsQuery }), catchAsync(async (req, res) => { const result = await reports.listTransactions(req.query); sendSuccess(res, result.items, { meta: result.meta }); }));
router.get('/reports/transactions/export', validate({ query: schemas.transactionsQuery }), catchAsync(async (req, res) => {
  const csv = await reports.transactionsCsv(req.query);
  res.set('Content-Type', 'text/csv; charset=utf-8');
  res.set('Content-Disposition', `attachment; filename="transactions-${req.query.from || 'last-30-days'}-${req.query.to || 'today'}.csv"`);
  // A byte-order mark so Excel opens names and currencies as UTF-8.
  res.send(`\uFEFF${csv}`);
}));
router.get('/profile', controller.profile);
router.patch('/profile', validate({ body: schemas.adminProfileBody }), controller.updateProfile);
router.put('/password', validate({ body: changePasswordSchema }), controller.password);
export default router;
