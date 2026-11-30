import mongoose from 'mongoose';

// A message from the public contact page. Kept in the database so nothing is lost if email is not set up.
const contactSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 254 },
    phone: { type: String, trim: true, maxlength: 20 },
    topic: { type: String, enum: ['demo', 'pricing', 'support', 'other'], default: 'other' },
    message: { type: String, required: true, trim: true, maxlength: 2000 },
    handled: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);
contactSchema.index({ handled: 1, createdAt: -1 });

export const ContactMessage = mongoose.model('ContactMessage', contactSchema);
export default ContactMessage;
