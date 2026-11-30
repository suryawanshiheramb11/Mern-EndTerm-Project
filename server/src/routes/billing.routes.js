import { Router } from 'express';
import { z } from 'zod';
import * as ctrl from '../controllers/billing.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { paymentLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';

const router = Router();
router.use(authenticate);

router.get('/', ctrl.status);
router.post('/order', paymentLimiter, validate({ body: z.object({ months: z.number().int().min(1).max(12).default(1) }).strict() }), ctrl.createOrder);
router.post(
  '/verify',
  paymentLimiter,
  validate({ body: z.object({ razorpay_order_id: z.string().min(1).max(100), razorpay_payment_id: z.string().min(1).max(100), razorpay_signature: z.string().min(1).max(200) }).strict() }),
  ctrl.verify,
);

export default router;
