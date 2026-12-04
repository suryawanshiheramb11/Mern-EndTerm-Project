import mongoose from 'mongoose';
import { isValidGstin } from './src/utils/gst.js';
const CH='0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'; let g;
for (const c of CH){ const t='29ABCPS1234L1Z'+c; if(isValidGstin(t)){g=t;break;} }
console.log('GSTIN', g);
await mongoose.connect('mongodb://127.0.0.1:27555/stayos_demo', { serverSelectionTimeoutMS: 5000 });
const r = await mongoose.connection.db.collection('properties').updateOne({ name: 'Sunrise PG' }, { $set: { 'billing.legalName': 'Sunrise PG Services', 'billing.gstin': g, 'billing.pan': 'ABCPS1234L', 'billing.gstTreatment': 'taxable', 'billing.gstRatePercent': 12, 'billing.sacCode':'996311', 'billing.bank.upiId':'sunrisepg@upi','billing.bank.bankName':'HDFC Bank' } });
console.log(r.modifiedCount); await mongoose.disconnect(); process.exit(0);
