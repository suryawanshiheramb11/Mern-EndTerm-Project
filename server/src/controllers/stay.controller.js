import { asyncHandler } from '../middleware/asyncHandler.js';
import { ApiResponse } from '../utils/ApiResponse.js';
import { serializeBed, serializeStay } from '../utils/serializers.js';
import * as stayService from '../services/stay.service.js';
import * as depositService from '../services/deposit.service.js';
import { renderInvoicePdf } from '../services/invoicePdf.service.js';

const outcome = ({ stay, bed, previousStay, releasedBed }) => ({
  stay: serializeStay(stay),
  bed: serializeBed(bed),
  ...(previousStay && { previousStay: serializeStay(previousStay), releasedBed: serializeBed(releasedBed) }),
});

export const create = asyncHandler(async (req, res) => {
  const result = await stayService.createStay(req.user, req.body);
  const body = outcome(result);
  if (result.invite) {
    body.invite = { user: result.invite.user.toSafeJSON(), inviteToken: result.invite.token, linked: Boolean(result.invite.linked) };
  }
  if (result.inviteError) body.inviteError = result.inviteError;
  ApiResponse.created(res, body, req.body.action === 'reserve' ? 'Bed reserved' : 'Checked in');
});

export const transfer = asyncHandler(async (req, res) => {
  const result = await stayService.transferStay(req.user, req.params.id, req.body);
  ApiResponse.send(res, outcome(result), 'Resident transferred');
});

export const list = asyncHandler(async (req, res) => {
  const { items, pagination } = await stayService.listStays(req.user, req.query);
  ApiResponse.send(res, { items: items.map(serializeStay), pagination });
});

export const get = asyncHandler(async (req, res) => {
  ApiResponse.send(res, { stay: serializeStay(await stayService.getStay(req.user, req.params.id)) });
});

export const receiveDeposit = asyncHandler(async (req, res) => {
  ApiResponse.created(res, await depositService.recordDepositReceived(req.user, req.params.id, req.body), 'Deposit recorded as received');
});

export const depositReceipt = asyncHandler(async (req, res) => {
  ApiResponse.send(res, { invoice: await depositService.buildDepositReceipt(req.user, req.params.id) });
});

export const depositReceiptPdf = asyncHandler(async (req, res) => {
  const receipt = await depositService.buildDepositReceipt(req.user, req.params.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${receipt.document.number}.pdf"`);
  res.setHeader('Cache-Control', 'private, no-store');
  renderInvoicePdf(receipt).pipe(res);
});
