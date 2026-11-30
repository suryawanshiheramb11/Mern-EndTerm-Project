import { Router } from 'express';
import * as ctrl from '../controllers/leave.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { authLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { pageQuery } from '../validators/me.schema.js';
import { createLeaveSchema, decisionSchema, leaveParams, listLeavesQuery, tokenParams } from '../validators/leave.schema.js';

/*
 * Late entry and leave. Students request; wardens (and the owner) approve in the app or from the
 * emailed link; security guards see what is approved and record who leaves and returns.
 * The service enforces property scope and the leaves.* permissions.
 */
const router = Router();

// Emailed approval link: no session, so it is rate-limited and the token is single-use.
router.get('/approval/:token', authLimiter, validate({ params: tokenParams }), ctrl.linkSummary);
router.post('/approval/:token', authLimiter, validate({ params: tokenParams, body: decisionSchema }), ctrl.linkDecide);

router.use(authenticate);

router.post('/', authorize('student'), validate({ body: createLeaveSchema }), ctrl.create);
router.get('/mine', authorize('student'), validate({ query: pageQuery }), ctrl.mine);
router.post('/:id/cancel', authorize('student'), validate({ params: leaveParams }), ctrl.cancel);

router.get('/', authorize('owner', 'warden', 'security'), validate({ query: listLeavesQuery }), ctrl.list);
router.post('/:id/decision', authorize('owner', 'warden'), validate({ params: leaveParams, body: decisionSchema }), ctrl.decide);
router.post('/:id/out', authorize('owner', 'warden', 'security'), validate({ params: leaveParams }), ctrl.markOut);
router.post('/:id/in', authorize('owner', 'warden', 'security'), validate({ params: leaveParams }), ctrl.markIn);

export default router;
