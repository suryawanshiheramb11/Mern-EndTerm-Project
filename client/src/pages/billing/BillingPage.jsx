import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import ErrorBanner from '../../components/ErrorBanner.jsx';
import { SkeletonDetail } from '../../components/Skeleton.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { formatPaise } from '../../lib/format.js';
import { loadCheckout } from '../../lib/razorpay.js';
import { createPlanOrder, getPlan, verifyPlanPayment } from '../../services/billing.js';

const MONTHS = [1, 3, 6, 12];
const STATUS = {
  trialing: { label: 'Free trial', tone: 'bg-blue-50 text-blue-700' },
  active: { label: 'Active', tone: 'bg-green-50 text-green-700' },
  expired: { label: 'Expired', tone: 'bg-red-50 text-red-700' },
};
const date = (d) => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

export default function BillingPage() {
  const { user } = useAuth();
  const qc = useQueryClient();
  const [months, setMonths] = useState(1);
  const [paying, setPaying] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState(false);
  const { data, error: loadError, isLoading } = useQuery({ queryKey: ['billing'], queryFn: getPlan });

  if (isLoading) return <SkeletonDetail cards={2} />;
  const plan = data?.plan;
  const status = STATUS[plan?.status] ?? STATUS.expired;

  const pay = async () => {
    setError(null);
    setDone(false);
    setPaying(true);
    try {
      const [order] = await Promise.all([createPlanOrder(months), loadCheckout()]);
      const checkout = new window.Razorpay({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amountPaise,
        currency: order.currency,
        name: 'StayOS',
        description: order.description,
        theme: { color: '#0a66d6' },
        prefill: { name: user.name, email: user.email },
        modal: { confirm_close: true, ondismiss: () => setPaying(false) },
        handler: async (response) => {
          try {
            await verifyPlanPayment(response);
            setDone(true);
          } catch (err) {
            setError(err);
          }
          await qc.invalidateQueries({ queryKey: ['billing'] });
          setPaying(false);
        },
      });
      checkout.on('payment.failed', (r) => setError(new Error(r.error?.description || 'The payment did not go through. You have not been charged, or the bank will refund it.')));
      checkout.open();
    } catch (err) {
      setError(err);
      setPaying(false);
    }
  };

  const perMonth = plan?.pricePerMonthPaise ?? 0; // beds x price per bed, worked out by the server
  const beds = plan?.beds ?? 1;
  return (
    <div className="max-w-2xl space-y-6">
      <h1 className="page-title">Plan &amp; billing</h1>
      <ErrorBanner error={loadError ?? error} />
      {done && <p className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-800">Payment received. Your plan is active.</p>}

      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[13px] font-medium text-slate-500">Current plan</p>
            <p className="mt-1 text-xl font-semibold tracking-tight text-slate-800">StayOS · {formatPaise(plan?.pricePerBedPaise ?? 0)} per bed / month</p>
          </div>
          <span className={`rounded-full px-3 py-1 text-xs font-semibold ${status.tone}`}>{status.label}</span>
        </div>
        <p className="rounded-lg bg-slate-50 px-4 py-3 text-sm text-slate-600">You have <strong className="text-slate-800">{beds} bed{beds === 1 ? '' : 's'}</strong>, so one month is <strong className="text-slate-800">{formatPaise(perMonth)}</strong>. The price follows your bed count when you pay.</p>
        <dl className="grid gap-4 text-sm sm:grid-cols-3">
          <div><dt className="text-slate-500">{plan?.status === 'trialing' ? 'Trial ends' : 'Access until'}</dt><dd className="mt-1 font-medium text-slate-800">{plan ? date(plan.accessUntil) : '—'}</dd></div>
          <div><dt className="text-slate-500">Days left</dt><dd className="mt-1 font-medium text-slate-800">{plan?.daysLeft ?? 0}</dd></div>
          <div><dt className="text-slate-500">Free trial {plan?.status === 'trialing' ? 'ends' : 'ended'}</dt><dd className="mt-1 font-medium text-slate-800">{plan ? date(plan.trialEndsAt) : '—'}</dd></div>
        </dl>
        {plan?.status === 'expired' && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">Your trial has ended. You can still view your data, but adding or changing anything is paused until you subscribe.</p>}
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="text-lg font-semibold tracking-tight text-slate-800">{plan?.status === 'active' ? 'Add more time' : 'Subscribe'}</h2>
        <div role="radiogroup" aria-label="Months" className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {MONTHS.map((m) => (
            <button key={m} type="button" role="radio" aria-checked={months === m} onClick={() => setMonths(m)} className={`rounded-xl border px-3 py-3 text-left ${months === m ? 'border-accent bg-accent-tint' : 'border-slate-300 hover:bg-slate-50'}`}>
              <span className="block text-sm font-semibold text-slate-800">{m} month{m > 1 ? 's' : ''}</span>
              <span className="tnum mt-0.5 block text-sm text-slate-500">{formatPaise(perMonth * m)}</span>
            </button>
          ))}
        </div>
        {data?.canPay ? (
          <button type="button" disabled={paying} onClick={pay} className="inline-flex min-h-[44px] w-full items-center justify-center rounded-full bg-accent px-6 text-[15px] font-semibold text-onaccent hover:bg-accent-hover disabled:opacity-60 sm:w-auto">
            {paying ? 'Opening payment…' : `Pay ${formatPaise(perMonth * months)} with Razorpay`}
          </button>
        ) : (
          <p className="text-sm text-slate-500">Only the owner can pay for the plan.</p>
        )}
        <p className="text-xs text-slate-500">Secured by Razorpay. UPI, cards and netbanking are accepted. Time is added on top of what you have left.</p>
      </section>
    </div>
  );
}
