import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_HOME } from '../lib/roles.js';
import ThemeToggle from './ThemeToggle.jsx';
import Icon from './Icon.jsx';
import MobileNav from './MobileNav.jsx';
import NotificationBell from './notifications/NotificationBell.jsx';

export default function Topbar() {
  const { user, logout, switchView } = useAuth();
  const acting = user.realRole && user.role === 'student';
  return (
    <header className="glass sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-slate-200 px-4 md:px-8">
      <MobileNav />
      <div className="ml-auto flex items-center gap-2 text-sm">
        <ThemeToggle />
        {user.hasResidentProfile && (
          <button
            type="button"
            onClick={() => switchView(acting ? null : 'student')}
            className="rounded-full border border-slate-300 px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:text-sm"
          >
            {acting ? `Back to ${user.realRole} view` : 'Resident view'}
          </button>
        )}
        <NotificationBell to={`${ROLE_HOME[user.role]}/notifications`} />
        <Link to={`${ROLE_HOME[user.role]}/profile`} className="hidden items-center gap-2 rounded-lg px-2 py-1 hover:bg-slate-100 sm:flex" title="Edit profile">
          <span className="font-medium text-slate-800">{user.name}</span>
          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium capitalize text-slate-600">{user.role}</span>
        </Link>
        <button type="button" onClick={logout} className="flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium text-slate-600 hover:bg-slate-100">
          <Icon name="logout" size={18} />
          <span className="hidden sm:inline">Log out</span>
          <span className="sr-only sm:hidden">Log out</span>
        </button>
      </div>
    </header>
  );
}
