import { useEffect, useRef, useState } from 'react';
import { useTheme } from '../../lib/theme.js';

const SRC = 'https://accounts.google.com/gsi/client';
let loading;
const loadGoogle = () => {
  if (window.google?.accounts?.id) return Promise.resolve();
  loading ??= new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = SRC;
    s.async = true;
    s.onload = resolve;
    s.onerror = () => { loading = undefined; reject(new Error('Could not load Google sign-in')); };
    document.head.appendChild(s);
  });
  return loading;
};

// Google's own button once the server has a Google client id; nothing before that.
export default function GoogleButton({ clientId, intent = 'login', onCredential, onError }) {
  const box = useRef(null);
  const handlers = useRef({ onCredential, onError });
  handlers.current = { onCredential, onError };
  const { theme } = useTheme();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!clientId) return undefined;
    let cancelled = false;
    loadGoogle()
      .then(() => {
        if (cancelled || !box.current) return;
        window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => handlers.current.onCredential(r.credential), ux_mode: 'popup' });
        box.current.innerHTML = '';
        window.google.accounts.id.renderButton(box.current, {
          type: 'standard', shape: 'pill', size: 'large', logo_alignment: 'center',
          theme: theme === 'dark' ? 'filled_black' : 'outline',
          text: intent === 'register' ? 'signup_with' : 'signin_with',
          width: Math.min(380, box.current.offsetWidth || 320),
        });
        setReady(true);
      })
      .catch((e) => handlers.current.onError?.(e));
    return () => { cancelled = true; };
  }, [clientId, theme, intent]);

  // Not configured on the server: show nothing rather than a dead button. It appears by itself once GOOGLE_CLIENT_ID is set.
  if (!clientId) return null;
  return <div ref={box} className={`flex min-h-[44px] w-full justify-center ${ready ? '' : 'animate-pulse rounded-full bg-slate-100'}`} aria-label="Continue with Google" />;
}
