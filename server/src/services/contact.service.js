import { env } from '../config/env.js';
import { ContactMessage } from '../models/ContactMessage.js';
import { assertDeliverableEmail } from '../utils/emailCheck.js';
import { logger } from '../utils/logger.js';
import { sendEmail } from './emailTransport.js';

const TOPIC = { demo: 'Book a demo', pricing: 'Pricing', support: 'Support', other: 'Other' };

/** Saves the message first (so it is never lost), then emails it to the owner of the platform. */
export const submitContact = async (input) => {
  await assertDeliverableEmail(input.email);
  const message = await ContactMessage.create(input);
  try {
    await sendEmail({
      to: env.CONTACT_EMAIL,
      replyTo: input.email,
      subject: `StayOS contact: ${TOPIC[input.topic ?? 'other']} from ${input.name}`.replace(/[\r\n]+/g, ' ').slice(0, 150),
      text: `${input.name} <${input.email}>${input.phone ? `\nPhone: ${input.phone}` : ''}\nTopic: ${TOPIC[input.topic ?? 'other']}\n\n${input.message}`,
    });
  } catch (err) {
    logger.error('Contact email failed', err.message); // the message is stored; nothing is lost
  }
  return message;
};

export const listContactMessages = (limit = 100) => ContactMessage.find().sort({ createdAt: -1 }).limit(limit).lean();
export const markHandled = (id, handled) => ContactMessage.findByIdAndUpdate(id, { handled }, { new: true }).lean();
