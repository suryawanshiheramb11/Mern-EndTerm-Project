import { Router } from 'express';
import * as ctrl from '../controllers/enquiry.controller.js';
import { submitContact } from '../services/contact.service.js';
import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { enquiryLimiter } from '../middleware/rateLimiters.js';
import { validate } from '../middleware/validate.js';
import { idParams, propertyParams } from '../validators/common.js';
import { contactSchema, convertSchema, listEnquiriesQuery, publicEnquirySchema, staffEnquirySchema, updateEnquirySchema } from '../validators/enquiry.schema.js';

/*
 * Leads. The public router (/api/public) needs no sign-in and shows only what an owner chose to publish;
 * the staff router (/api/enquiries) is for owners and wardens, scoped to their properties.
 */
export const publicRouter = Router();
publicRouter.get('/properties/:propertyId', validate({ params: propertyParams }), ctrl.publicListing);
publicRouter.post('/properties/:propertyId/enquiries', enquiryLimiter, validate({ params: propertyParams, body: publicEnquirySchema }), ctrl.publicSubmit);

publicRouter.post('/contact', enquiryLimiter, validate({ body: contactSchema }), asyncHandler(async (req, res) => {
  const { website, ...input } = req.body; // eslint-disable-line no-unused-vars
  await submitContact(input);
  ApiResponse.created(res, {}, 'Thanks! We will get back to you soon.');
}));

const router = Router();
const staff = authorize('owner', 'warden');
router.use(authenticate, staff);

router.get('/', validate({ query: listEnquiriesQuery }), ctrl.list);
router.post('/', validate({ body: staffEnquirySchema }), ctrl.add);
router.patch('/:id', validate({ params: idParams, body: updateEnquirySchema }), ctrl.update);
router.post('/:id/convert', validate({ params: idParams, body: convertSchema }), ctrl.convert);

export default router;
