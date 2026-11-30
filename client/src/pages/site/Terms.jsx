import { Link } from 'react-router-dom';
import SitePage from '../../components/site/SitePage.jsx';
import Reveal from '../../components/site/Reveal.jsx';
import { PRICING } from '../../lib/pricing.js';
import { CONTACT } from '../../lib/site.js';

const UPDATED = '30 November 2026';
const PCT = PRICING.onlineCommissionPercent;
const PER_BED = PRICING.perBedPerMonthRupees;

// Each section is [heading, paragraphs[]]. Strings in a list render as bullets.
const SECTIONS = [
  ['1. About these terms', [
    'These Terms and Conditions ("Terms") govern your use of StayOS (the "Service"), a website and software for running paying-guest (PG) accommodation, hostels and rented rooms, operated by StayOS ("we", "us", "our").',
    'By creating an account, signing in, or using the Service in any way, you agree to these Terms. If you do not agree, please do not use the Service. If you use the Service on behalf of a business, you confirm that you may bind that business to these Terms.',
  ]],
  ['2. Who uses StayOS', [
    'The Service has different kinds of accounts. An **Owner** registers, adds properties and is responsible for everything done under that property. Owners may invite **Wardens**, **Maintenance staff** and **Security guards** with limited permissions, and may give **Students** (residents) a login. A resident or staff member uses the Service only because their owner gave them access.',
    'You must give accurate information, keep your password and sign-in codes private, and tell us at once if you think someone else has used your account. You are responsible for activity under your account. Owners are responsible for the accounts they create and for removing access when someone leaves.',
    'You must be at least 18 years old to register as an owner. Residents under 18 may use the Service only with the knowledge of a parent or guardian.',
  ]],
  ['3. Plans, free trial and fees', [
    `New owners get a free trial of ${PRICING.trialDays} days with the complete software. After the trial, the Service costs ₹${PER_BED} per bed per month. The number of beds is counted from the beds in your active properties that are in use. Retired beds are not billed.`,
    'You pay in advance, for 1, 3, 6 or 12 months at a time, online through Razorpay. Time you buy is added on top of the time you already have. We may change the price or the way it is charged; a change applies from your next purchase and we will show it on the pricing page before you pay.',
    'If your trial or paid time ends, your workspace becomes read-only: you can still view your data and pay to continue, but you cannot add or change records until you do. We do not delete your data because of non-payment.',
    'Fees are charged for access to the Service and are not refundable once the time has been added, except where the law requires it or where we billed you in error. If you believe you were charged incorrectly, write to us within 30 days.',
    'Prices are stated in Indian rupees. Where tax applies to our fees, it is added or included as shown at the time of payment.',
  ]],
  ['4. Commission on online payments', [
    `When a resident pays rent or any other amount online through the payment gateway in StayOS, we charge a commission of **${PCT}%** of the amount of each successful payment (the "Online Payment Commission").`,
    [
      'The commission is calculated on the amount paid by the resident for that payment and is recorded against the payment.',
      'It applies only to payments made through the payment gateway. Payments that staff record themselves (cash, UPI to your own account, bank transfer) carry no commission.',
      'It is charged to the owner of the property. Residents pay the rent amount shown to them; we do not add the commission to what a resident pays unless it is clearly shown to them before they pay.',
      'We may deduct the commission from the amount we pay out to the owner, or invoice it to the owner, as we tell you. Applicable taxes on the commission, if any, are in addition.',
      'If an online payment is fully refunded or fails, the commission on that payment is not charged, or is reversed.',
      'We may change the commission rate with at least 30 days’ notice shown in the Service or sent to the owner. A change does not apply to payments already made.',
    ],
    'Payments are processed by our payment partner, currently Razorpay. Their terms, and the rules of the banks and card or UPI networks involved, also apply to each payment. We do not store full card numbers, UPI PINs or net-banking passwords.',
  ]],
  ['5. Your data and your residents’ data', [
    'You keep ownership of the information you put into StayOS, such as properties, rooms, residents, payments, complaints and enquiries ("Your Data"). You give us permission to store, process and display it as needed to provide the Service to you, and to produce reports, receipts and invoices from it.',
    'As an owner you decide what personal information about residents, guardians and staff goes into the Service (for example contact details, guardian details, health notes and ID verification status). You are responsible for having the right to collect it, for telling residents how it is used, and for following the laws that apply to you, including the Digital Personal Data Protection Act, 2023 and any local rules on tenant or guest records.',
    'We use reasonable security measures: passwords are stored hashed, access is controlled by role and by property, and sensitive actions are logged. No system is completely secure, and we cannot promise it will never be breached.',
    'We use your data only to run and improve the Service, to keep it secure, to contact you about it, and as the law requires. We do not sell your data. We may use trusted providers (for example hosting, database, email and payment services) who handle data for us under their own safeguards.',
    'You can export your reports as CSV at any time. If you stop using the Service, you can ask us to delete your account and data; we may keep what the law requires, such as financial records and invoices, for the period it requires.',
  ]],
  ['6. Invoices, receipts and tax', [
    'StayOS creates receipts, bills of supply and tax invoices from the details you enter, including your GSTIN and whether your rent is exempt or taxable. You are solely responsible for deciding whether GST applies to your supplies, for the details you enter, and for filing returns and paying tax.',
    'StayOS is software, not a tax, accounting or legal adviser. Please confirm your tax treatment with a qualified professional.',
  ]],
  ['7. Acceptable use', [
    'You agree not to:',
    [
      'break any law, or use the Service for anything unlawful, fraudulent or misleading;',
      'try to access another owner’s data, or probe, scan or attack the Service;',
      'upload malicious code, or overload or interfere with the Service;',
      'send spam or unwanted messages through enquiry, contact, invitation or notification features;',
      'collect or use personal information about people without a lawful reason; or',
      'resell or share your account, or copy the Service, except as these Terms allow.',
    ],
    'We may suspend or limit an account that breaks these Terms or puts others or the Service at risk, and will try to tell you why unless the law or safety prevents us.',
  ]],
  ['8. Enquiry pages and leads', [
    'An owner may turn on a public enquiry page for a property. What you publish there is visible to anyone, so only publish what you are happy to share. People who submit an enquiry give you their name and contact details; you may use them to respond to that enquiry and must handle them lawfully and not misuse them or send unrelated marketing.',
  ]],
  ['9. Availability and changes', [
    'We work to keep the Service available and your data safe, but we do not promise it will always be uninterrupted or free of errors. We may update, add or remove features, and may carry out maintenance. We will try to give notice of changes that significantly affect you.',
    'Messages such as reminders and approval links are sent by email, and by other channels only where the Service says so. We are not responsible for delays or failures of email, mobile networks or third-party services.',
  ]],
  ['10. Disclaimer and limits on liability', [
    'The Service is provided "as is" and "as available". To the fullest extent the law allows, we do not give any warranty that it will meet every need or be error-free, and we are not responsible for decisions you make using the information in it, such as charging rent, refunding deposits or approving leave.',
    'To the fullest extent the law allows, we are not liable for indirect or consequential loss, loss of profit, income, data or goodwill. Our total liability to you for any claim relating to the Service is limited to the fees you paid us for the Service in the 12 months before the claim arose. Nothing in these Terms limits liability that cannot be limited by law.',
    'Disputes between an owner and a resident or staff member (for example about rent, deposits or conduct) are between them. StayOS is not a party to the tenancy or accommodation arrangement.',
  ]],
  ['11. Ending your use', [
    'You may stop using the Service at any time. We may suspend or end your access if you break these Terms, do not pay fees that are due, or if we must do so by law. On ending, you can export your data for 30 days, after which we may delete it, apart from records we must keep. Sections that by their nature should continue (such as payment, liability and governing law) continue after the end.',
  ]],
  ['12. Changes to these Terms', [
    'We may update these Terms from time to time. When we make an important change we will tell you in the Service or by email. If you keep using the Service after a change takes effect, you accept the updated Terms. The date at the top shows when they were last updated.',
  ]],
  ['13. Governing law', [
    'These Terms are governed by the laws of India. Courts in India that have jurisdiction over our place of business will decide any dispute that cannot be settled by discussion, subject to any rights you have by law.',
  ]],
];

// "**bold**" inside a string becomes bold text.
const rich = (text) => text.split(/(\*\*[^*]+\*\*)/g).map((part, i) => (part.startsWith('**') ? <strong key={i} className="font-semibold text-slate-900">{part.slice(2, -2)}</strong> : part));

export default function Terms() {
  return (
    <SitePage width="max-w-3xl">
      <Reveal as="h1" className="text-[2.2rem] font-semibold leading-tight tracking-tight text-slate-900 sm:text-5xl">Terms and Conditions</Reveal>
      <Reveal as="p" delay={60} className="mt-3 text-sm text-slate-500">Last updated {UPDATED}</Reveal>

      <Reveal delay={100} className="mt-8 rounded-2xl border border-accent/30 bg-accent-tint p-5">
        <p className="text-sm font-semibold text-accent-ink">The short version</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
          <li>{PRICING.trialDays} days free, then ₹{PER_BED} per bed per month.</li>
          <li>{PCT}% commission on rent paid online through the payment gateway. No commission on payments you record yourself.</li>
          <li>You own your data. We do not sell it.</li>
          <li>You are responsible for your tax and legal compliance.</li>
        </ul>
      </Reveal>

      <div className="mt-10 space-y-9">
        {SECTIONS.map(([heading, blocks]) => (
          <Reveal as="section" key={heading}>
            <h2 className="text-xl font-semibold tracking-tight text-slate-900">{heading}</h2>
            <div className="mt-3 space-y-3 leading-relaxed text-slate-700">
              {blocks.map((b, i) => (Array.isArray(b)
                ? <ul key={i} className="list-disc space-y-1.5 pl-6">{b.map((li) => <li key={li}>{rich(li)}</li>)}</ul>
                : <p key={i}>{rich(b)}</p>))}
            </div>
          </Reveal>
        ))}

        <Reveal as="section">
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">14. Contact us</h2>
          <p className="mt-3 leading-relaxed text-slate-700">
            Questions about these Terms? Call <a className="font-semibold text-accent-ink hover:underline" href={`tel:+91${CONTACT.phone}`}>{CONTACT.phoneDisplay}</a>,
            email <a className="font-semibold text-accent-ink hover:underline" href={`mailto:${CONTACT.email}`}>{CONTACT.email}</a>,
            or use the <Link to="/contact" className="font-semibold text-accent-ink hover:underline">contact form</Link>.
          </p>
        </Reveal>
      </div>
    </SitePage>
  );
}
