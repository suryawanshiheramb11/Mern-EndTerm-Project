import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_HOME } from '../lib/roles.js';
import { getPlan } from '../services/billing.js';

// Trial countdown for owners and their staff; says nothing while a paid plan has plenty of time left.
export default function PlanBanner() {
  const { user } = useAuth();
  const { data } = useQuery({ queryKey: ['billing'], queryFn: getPlan, enabled: user.role !== 'superadmin', staleTime: 5 * 60 * 1000 });
  const plan = data?.plan;
  if (!plan) return null;
  const expired = plan.status === 'expired';
  if (plan.status === 'active' && plan.daysLeft > 7) return null;
  const owner = user.role === 'owner';
  const text = expired
    ? 'Your free trial has ended. Your data is safe, but adding or changing anything is paused.'
    : plan.status === 'trialing'
      ? `Free trial: ${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'} left.`
      : `Your plan renews in ${plan.daysLeft} day${plan.daysLeft === 1 ? '' : 's'}.`;
  return (
    <div role="status" className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2 text-sm md:px-8 ${expired ? 'bg-red-50 text-red-700' : 'bg-blue-50 text-blue-800'}`}>
      <span>{text}{!owner && expired && ' Ask your owner to subscribe.'}</span>
      {owner && <Link to={`${ROLE_HOME.owner}/billing`} className="font-semibold underline">{expired ? 'Subscribe now' : 'View plan'}</Link>}
    </div>
  );
}
