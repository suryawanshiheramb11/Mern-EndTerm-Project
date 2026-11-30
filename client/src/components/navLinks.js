import { hasAnyPermission, PERMISSIONS as P } from '../lib/permissions.js';
import { isOwnerLike, ROLE_HOME } from '../lib/roles.js';

// One source for the sidebar and the mobile menu, so both always show the same destinations.
export const buildNavLinks = (user, pathname) => {
  const home = ROLE_HOME[user.role];
  // Guards see the gate log and nothing else.
  if (user.role === 'security') return [{ to: home, label: 'Gate log', icon: 'shield', active: pathname === home }];
  const isOwner = isOwnerLike(user);
  const isSuper = user.role === 'superadmin';
  const starts = (path) => pathname.startsWith(path);
  const links = [];
  if (isSuper) links.push({ to: home, label: 'Platform', icon: 'shield', active: pathname === home });
  if (isOwner) {
    const dash = isSuper ? `${home}/dashboard` : home;
    links.push({ to: dash, label: 'Dashboard', icon: 'dashboard', active: pathname === dash });
  }
  links.push({
    to: isOwner ? `${home}/properties` : home,
    label: 'Properties',
    icon: 'building',
    active: isOwner ? starts(`${home}/properties`) : pathname === home || starts(`${home}/properties`),
  });
  if (user.role !== 'maintenance' && hasAnyPermission(user, P.RESIDENTS_VIEW)) links.push({ to: `${home}/residents`, label: 'Residents', icon: 'users', active: starts(`${home}/residents`) });
  // Maintenance staff have no access to finances.
  if ((isOwner || user.role === 'warden') && hasAnyPermission(user, P.PAYMENTS_VIEW)) {
    links.push({ to: `${home}/rent`, label: 'Rent', icon: 'rent', active: starts(`${home}/rent`) });
    links.push({ to: `${home}/refunds`, label: 'Refunds', icon: 'refund', active: starts(`${home}/refunds`) });
  }
  if (user.role !== 'maintenance' && hasAnyPermission(user, P.FINANCES_VIEW)) links.push({ to: `${home}/expenses`, label: 'Expenses', icon: 'receipt', active: starts(`${home}/expenses`) });
  if (user.role !== 'maintenance' && hasAnyPermission(user, P.FINANCES_VIEW, P.REPORTS_VIEW)) links.push({ to: `${home}/reports`, label: 'Reports', icon: 'chart', active: starts(`${home}/reports`) });
  if (isOwner || (user.role === 'warden' && hasAnyPermission(user, P.RESIDENTS_VIEW))) links.push({ to: `${home}/enquiries`, label: 'Enquiries', icon: 'inbox', active: starts(`${home}/enquiries`) });
  if (isOwner || (user.role === 'warden' && hasAnyPermission(user, P.LEAVES_MANAGE))) links.push({ to: `${home}/leaves`, label: 'Leave & late entry', icon: 'clock', active: starts(`${home}/leaves`) });
  links.push({ to: `${home}/complaints`, label: user.role === 'maintenance' ? 'My tasks' : 'Complaints', icon: 'message', active: starts(`${home}/complaints`) });
  if (user.role === 'owner') links.push({ to: `${home}/billing`, label: 'Plan & billing', icon: 'card', active: starts(`${home}/billing`) });
  return links;
};
