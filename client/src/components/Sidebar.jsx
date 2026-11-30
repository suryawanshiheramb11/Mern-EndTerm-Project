import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_HOME } from '../lib/roles.js';
import { buildNavLinks } from './navLinks.js';
import Icon from './Icon.jsx';

const ROLE_LABEL = { superadmin: 'Platform admin', owner: 'Owner', warden: 'Warden', maintenance: 'Maintenance', student: 'Student' };

export function NavList({ links, onNavigate }) {
  return (
    <nav aria-label="Main" className="space-y-1.5">
      {links.map((l) => (
        <Link
          key={l.to}
          to={l.to}
          onClick={onNavigate}
          aria-current={l.active ? 'page' : undefined}
          className={`flex items-center gap-3.5 rounded-xl px-3.5 py-3 text-[15px] font-medium transition-colors ${l.active ? 'bg-accent-tint font-semibold text-accent-ink' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-800'}`}
        >
          <span className="grid h-6 w-6 shrink-0 place-items-center"><Icon name={l.icon} /></span>
          <span className="truncate">{l.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function Wordmark() {
  return (
    <div className="flex items-center gap-3 px-3 pb-5 pt-6">
      <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-accent text-onaccent"><Icon name="home" size={20} /></span>
      <span className="text-lg font-semibold tracking-tight text-slate-800">StayOS</span>
    </div>
  );
}

export function UserCard({ onNavigate }) {
  const { user } = useAuth();
  return (
    <Link to={`${ROLE_HOME[user.role]}/profile`} onClick={onNavigate} className="flex items-center gap-3 rounded-xl px-3 py-3 hover:bg-slate-100" title="Edit profile">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-accent-tint text-sm font-semibold text-accent-ink">{(user.name ?? '?').trim().charAt(0).toUpperCase()}</span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-semibold text-slate-800">{user.name}</span>
        <span className="block truncate text-xs text-slate-500">{ROLE_LABEL[user.role] ?? user.role}</span>
      </span>
    </Link>
  );
}

export default function Sidebar() {
  const { user } = useAuth();
  const { pathname } = useLocation();
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-slate-200 bg-white px-4 lg:w-72 md:flex">
      <Wordmark />
      <p className="px-3.5 pb-3 pt-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">Menu</p>
      <div className="min-h-0 flex-1 overflow-y-auto pb-4"><NavList links={buildNavLinks(user, pathname)} /></div>
      <div className="border-t border-slate-200 py-4"><UserCard /></div>
    </aside>
  );
}
