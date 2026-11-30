import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import * as enquiries from '../services/enquiry.service.js';

export const publicListing = asyncHandler(async (req, res) => ApiResponse.send(res, { property: await enquiries.publicListing(req.params.propertyId) }));
export const publicSubmit = asyncHandler(async (req, res) => {
  await enquiries.submitPublic(req.params.propertyId, req.body);
  ApiResponse.created(res, {}, 'Thanks! The hostel will contact you soon.');
});

export const add = asyncHandler(async (req, res) => ApiResponse.created(res, await enquiries.addEnquiry(req.user, req.body), 'Enquiry added'));
export const list = asyncHandler(async (req, res) => ApiResponse.send(res, await enquiries.listEnquiries(req.user, req.query)));
export const update = asyncHandler(async (req, res) => ApiResponse.send(res, { enquiry: await enquiries.updateEnquiry(req.user, req.params.id, req.body) }, 'Enquiry updated'));
export const convert = asyncHandler(async (req, res) => ApiResponse.send(res, await enquiries.convertToResident(req.user, req.params.id, req.body), 'Converted to resident'));
