import mongoose from 'mongoose';

// One per owner. Access runs until the later of the trial end and the paid-until date.
const subscriptionSchema = new mongoose.Schema(
  {
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    trialEndsAt: { type: Date, required: true },
    paidUntil: { type: Date },
    // Beds the latest gateway payment covered. Adding beds beyond it needs a renewal, so paying for one bed
    // and then adding a hundred does not work.
    bedsCovered: { type: Number, min: 0 },
    payments: {
      type: [
        {
          _id: false,
          source: { type: String, enum: ['razorpay', 'granted'], required: true },
          razorpayPaymentId: { type: String },
          razorpayOrderId: { type: String },
          amountPaise: { type: Number, default: 0 },
          days: { type: Number, required: true },
          at: { type: Date, default: Date.now },
          by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, // who granted it, for source 'granted'
        },
      ],
      default: [],
    },
  },
  { timestamps: true },
);

export const Subscription = mongoose.model('Subscription', subscriptionSchema);
