import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import * as leaves from '../services/leave.service.js';

export const create = asyncHandler(async (req, res) => ApiResponse.created(res, { leave: await leaves.createLeave(req.user, req.body) }, 'Request sent for approval'));
export const mine = asyncHandler(async (req, res) => ApiResponse.send(res, await leaves.listMine(req.user, req.query)));
export const cancel = asyncHandler(async (req, res) => ApiResponse.send(res, { leave: await leaves.cancelMine(req.user, req.params.id) }, 'Request cancelled'));
export const list = asyncHandler(async (req, res) => ApiResponse.send(res, await leaves.listForStaff(req.user, req.query)));
export const decide = asyncHandler(async (req, res) => ApiResponse.send(res, { leave: await leaves.decideInApp(req.user, req.params.id, req.body) }, 'Decision recorded'));
export const markOut = asyncHandler(async (req, res) => ApiResponse.send(res, { leave: await leaves.gate(req.user, req.params.id, 'out') }, 'Marked out'));
export const markIn = asyncHandler(async (req, res) => ApiResponse.send(res, { leave: await leaves.gate(req.user, req.params.id, 'in') }, 'Marked in'));
export const linkSummary = asyncHandler(async (req, res) => ApiResponse.send(res, { leave: await leaves.summaryByToken(req.params.token) }));
export const linkDecide = asyncHandler(async (req, res) => ApiResponse.send(res, { leave: await leaves.decideByToken(req.params.token, req.body) }, 'Decision recorded'));
