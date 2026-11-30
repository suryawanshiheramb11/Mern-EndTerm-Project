import mongoose from 'mongoose';

export const LEAVE_TYPES = ['leave', 'late_entry'];
export const LEAVE_STATUSES = ['pending', 'approved', 'rejected', 'cancelled', 'out', 'returned'];

const ref = (model, opts = {}) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, ...opts });

/*
 * A student's request to be away overnight ('leave': leaves at fromAt, back by toAt) or to come in
 * after curfew ('late_entry': expected at toAt). A warden approves it (in the app or from the
 * emailed link), and the security guard records the actual exit and return at the gate.
 */
const leaveSchema = new mongoose.Schema(
  {
    property: ref('Property', { required: true, index: true }),
    resident: ref('Resident', { required: true, index: true }),
    student: ref('User', { required: true }),
    type: { type: String, enum: LEAVE_TYPES, required: true },
    fromAt: { type: Date, required: true },
    toAt: { type: Date, required: true },
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    destination: { type: String, trim: true, maxlength: 200 },
    contactPhone: { type: String, trim: true, maxlength: 20 },
    status: { type: String, enum: LEAVE_STATUSES, default: 'pending', index: true },

    decidedBy: ref('User'),
    decidedVia: { type: String, enum: ['app', 'link'] },
    decidedAt: { type: Date },
    decisionNote: { type: String, trim: true, maxlength: 300 },

    // Only the hash is stored; the raw token exists in the approval email alone.
    approvalTokenHash: { type: String, select: false, index: { unique: true, sparse: true } },
    approvalExpiresAt: { type: Date, select: false },

    outAt: { type: Date },
    inAt: { type: Date },
    gateBy: ref('User'), // the guard (or warden) who last recorded a gate event
  },
  { timestamps: true },
);

leaveSchema.index({ property: 1, status: 1, fromAt: 1 });
leaveSchema.index({ resident: 1, createdAt: -1 });

export const LeaveRequest = mongoose.model('LeaveRequest', leaveSchema);
export default LeaveRequest;
