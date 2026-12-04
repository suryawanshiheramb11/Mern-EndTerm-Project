import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Field } from './AuthForm.jsx';
import Icon from './Icon.jsx';
import ModalForm from './ModalForm.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { deleteAccount } from '../services/auth.js';

function DeleteAccountModal({ email, onClose, onDeleted }) {
  const [f, setF] = useState({ password: '', confirmEmail: '' });
  const set = (k) => (e) => setF((p) => ({ ...p, [k]: e.target.value }));
  const onSubmit = async () => {
    await deleteAccount(f);
    onDeleted();
  };
  return (
    <ModalForm title="Delete your account" onClose={onClose} onSubmit={onSubmit} submitLabel="Delete my account">
      <p className="text-sm text-slate-600">
        This signs you out everywhere and closes your account for good. Your name and sign-in are removed and <span className="font-medium">{email}</span> becomes free to use again.
        Payment and audit records stay with the property they belong to.
      </p>
      <Field label="Type your email to confirm" type="email" autoComplete="off" required value={f.confirmEmail} onChange={set('confirmEmail')} />
      <Field label="Your password" type="password" autoComplete="current-password" required value={f.password} onChange={set('password')} />
      <p className="text-xs text-slate-500">Signed in with Google and never set a password? Use “Forgot password” on the sign-in page first.</p>
    </ModalForm>
  );
}

// Change password, log out and delete account: the same three on every role's profile page.
export default function AccountActions() {
  const { user, logout } = useAuth();
  const [deleting, setDeleting] = useState(false);
  // Not from the "resident view" of an owner's login (that is a view of the same account), and never for the platform admin.
  const canDelete = user.role !== 'superadmin' && !user.realRole;

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <Link to="/change-password" className="inline-flex items-center rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">Change password</Link>
        <button type="button" onClick={logout} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-sm font-medium hover:bg-slate-50">
          <Icon name="logout" size={16} />
          Log out
        </button>
      </div>

      {canDelete && (
        <section className="rounded-lg border border-red-200 bg-white p-4">
          <h2 className="font-semibold text-red-700">Delete account</h2>
          <p className="mt-1 text-sm text-slate-600">Closes your account for good. {user.role === 'owner' ? 'You must check out every resident first. ' : ''}This cannot be undone.</p>
          <button type="button" onClick={() => setDeleting(true)} className="mt-3 rounded-md border border-red-300 px-3 py-2 text-sm font-medium text-red-700 hover:bg-red-50">Delete my account</button>
        </section>
      )}
      {deleting && <DeleteAccountModal email={user.email} onClose={() => setDeleting(false)} onDeleted={logout} />}
    </>
  );
}
