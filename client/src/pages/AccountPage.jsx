import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

function Row({ label, children }) {
  return (
    <div className="flex justify-between gap-4 py-1 text-sm">
      <dt className="text-slate-500">{label}</dt>
      <dd className="text-right text-slate-800">{children ?? '—'}</dd>
    </div>
  );
}

export default function AccountPage() {
  const { user } = useAuth();
  return (
    <div className="space-y-4">
      <h1 className="page-title">Profile</h1>
      <section className="rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-2 font-semibold text-slate-800">Account</h2>
        <dl>
          <Row label="Name">{user.name}</Row>
          <Row label="Email">{user.email}</Row>
          <Row label="Role"><span className="capitalize">{user.role}</span></Row>
        </dl>
      </section>
      <Link to="/change-password" className="inline-block rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Change password</Link>
    </div>
  );
}
