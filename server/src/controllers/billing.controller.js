import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { createSubscriptionOrder, verifyAndRecord } from '../services/razorpay.service.js';
import { getPlan, planOwnerFor } from '../services/billing.service.js';

export const status = asyncHandler(async (req, res) => {
  const owner = await planOwnerFor(req.user);
  ApiResponse.send(res, { plan: owner ? await getPlan(owner) : null, canPay: req.user.role === 'owner' });
});

export const createOrder = asyncHandler(async (req, res) => ApiResponse.created(res, { order: await createSubscriptionOrder(req.user, req.body) }, 'Order created'));

export const verify = asyncHandler(async (req, res) => {
  const { plan } = await verifyAndRecord(req.user, req.body);
  ApiResponse.send(res, { plan }, 'Plan updated');
});
