import { useState } from 'react';
import Icon from './Icon.jsx';

// A password box with a show/hide eye. `className` styles the input; room is added on the right for the button.
export default function PasswordInput({ className = '', ...props }) {
  const [shown, setShown] = useState(false);
  return (
    <span className="relative block">
      <input {...props} type={shown ? 'text' : 'password'} className={`${className} pr-11`} />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-xl text-slate-500 hover:text-slate-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
      >
        <Icon name={shown ? 'eyeOff' : 'eye'} size={20} />
      </button>
    </span>
  );
}
