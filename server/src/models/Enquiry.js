import mongoose from 'mongoose';

export const ENQUIRY_STATUSES = ['new', 'contacted', 'visit_scheduled', 'converted', 'lost'];
export const ENQUIRY_SOURCES = ['website', 'walk_in', 'phone', 'referral', 'other'];
export const ENQUIRY_INTERESTS = ['any', 'single', 'double', 'triple', 'dorm'];

const ref = (model, opts = {}) => ({ type: mongoose.Schema.Types.ObjectId, ref: model, ...opts });

/*
 * A lead: someone asking about a bed, from the public enquiry page or entered by staff (walk-in, phone).
 * Staff move it through the pipeline, keep notes and a follow-up date, and can convert it to a resident.
 */
const enquirySchema = new mongoose.Schema(
  {
    property: ref('Property', { required: true }),
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    phone: { type: String, required: true, trim: true, maxlength: 20 },
    phoneKey: { type: String, required: true }, // last 10 digits, to spot the same person asking twice
    email: { type: String, lowercase: true, trim: true, maxlength: 254 },
    interest: { type: String, enum: ENQUIRY_INTERESTS, default: 'any' },
    moveInDate: { type: Date },
    budgetPaise: { type: Number, min: 0 },
    message: { type: String, trim: true, maxlength: 1000 },
    source: { type: String, enum: ENQUIRY_SOURCES, default: 'website' },
    status: { type: String, enum: ENQUIRY_STATUSES, default: 'new' },
    followUpAt: { type: Date },
    lostReason: { type: String, trim: true, maxlength: 200 },
    resident: ref('Resident'), // set when converted
    askedAgainCount: { type: Number, default: 0 },
    lastAskedAt: { type: Date, default: Date.now },
    createdBy: ref('User'),
    notes: {
      type: [{ _id: false, text: { type: String, required: true, maxlength: 500 }, by: ref('User'), byName: String, at: { type: Date, default: Date.now } }],
      default: [],
    },
  },
  { timestamps: true },
);

enquirySchema.index({ property: 1, status: 1, createdAt: -1 });
enquirySchema.index({ property: 1, phoneKey: 1, createdAt: -1 });
enquirySchema.index({ property: 1, followUpAt: 1 });

export const Enquiry = mongoose.model('Enquiry', enquirySchema);
export default Enquiry;
