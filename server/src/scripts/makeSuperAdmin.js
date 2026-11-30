import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

// Operator-only: needs database access. Usage: npm run make-superadmin -- someone@example.com
const email = String(process.argv[2] ?? '').trim().toLowerCase();
if (!email) {
  console.error('Usage: npm run make-superadmin -- <email>');
  process.exit(1);
}
await mongoose.connect(env.MONGO_URI);
const user = await User.findOneAndUpdate({ email }, { role: 'superadmin', emailVerified: true, status: 'active' }, { new: true });
console.log(user ? `${email} is now superadmin` : `No user with email ${email}. Register or sign in with Google first.`);
await mongoose.disconnect();
