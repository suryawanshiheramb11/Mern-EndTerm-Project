import { useId } from 'react';

/** The StayOS mark: a roof with a care cross over a bed (a home that looks after people). Same artwork as /favicon.svg. */
export default function Logo({ size = 32, className = '' }) {
  const id = useId();
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" className={`shrink-0 ${className}`} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b82f6" />
          <stop offset="1" stopColor="#0a4fc2" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="15" fill={`url(#${id})`} />
      <path d="M12 27 32 10l20 17" fill="none" stroke="#fff" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 17.5v8M28 21.5h8" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
      <rect x="12" y="33" width="5" height="21" rx="2.5" fill="#fff" />
      <rect x="47" y="39" width="5" height="15" rx="2.5" fill="#fff" />
      <rect x="12" y="46" width="40" height="5" rx="2.5" fill="#fff" />
      <rect x="17" y="39.5" width="30" height="7.5" rx="3.2" fill="#fff" fillOpacity=".92" />
      <rect x="19.5" y="35.2" width="11" height="6" rx="3" fill="#bcd6ff" />
    </svg>
  );
}
