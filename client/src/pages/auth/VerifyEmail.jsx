import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyEmail } from '../../services/auth.js';

// Landing page for the link in the "Verify your StayOS email" message.
export default function VerifyEmail() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState(token ? 'checking' : 'missing');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    verifyEmail(token)
      .then(() => setState('done'))
      .catch((err) => {
        setError(err.errors?.[0]?.message ?? err.message);
        setState('failed');
      });
  }, [token]);

  const message = {
    checking: 'Verifying your email…',
    done: 'Your email is verified.',
    missing: 'This link is missing its token.',
    failed: error || 'This link is invalid or has expired.',
  }[state];

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-slate-50 text-slate-800">
      <p>{message}</p>
      <Link to="/login" className="font-medium text-accent-ink hover:underline">
        Log in
      </Link>
    </div>
  );
}
