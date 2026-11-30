import { inviteLink, phoneInviteLinks } from '../lib/inviteShare.js';

const btn = 'rounded-md border border-slate-300 px-3 py-1.5 text-sm font-medium hover:bg-slate-50';

/** Sends an invite link to a phone number via the sender's own WhatsApp / SMS app. */
export default function InvitePhoneShare({ token, phone, name, inviter }) {
  if (!token) return null;
  const message = `Hi ${name}, ${inviter} has invited you to StayOS. Set your password here: ${inviteLink(token)}`;
  const links = phoneInviteLinks(phone, message);
  if (!links) return <p className="text-xs text-slate-500">Add a valid phone number to send this invite by WhatsApp or SMS.</p>;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <a className={btn} href={links.whatsapp} target="_blank" rel="noreferrer">Send on WhatsApp</a>
      <a className={btn} href={links.sms}>Send by SMS</a>
    </div>
  );
}
