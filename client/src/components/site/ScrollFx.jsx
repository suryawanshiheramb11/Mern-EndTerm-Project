import { useEffect, useRef } from 'react';

const reduced = () => typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Scroll-linked motion for the landing hero: the headline drifts up and fades, the dashboard preview
 * tilts flat and grows into place, and the background glow lags behind. Attach the returned refs.
 * Does nothing for people who prefer reduced motion. Work is batched into one animation frame per scroll.
 */
export function useHeroParallax() {
  const text = useRef(null);
  const mock = useRef(null);
  const glow = useRef(null);
  useEffect(() => {
    if (reduced()) return undefined;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const y = window.scrollY;
      const h = window.innerHeight;
      const p = Math.min(1, y / (h * 0.55));
      if (text.current) {
        text.current.style.transform = `translate3d(0, ${Math.min(y, 700) * 0.14}px, 0)`;
        text.current.style.opacity = String(Math.max(0, 1 - y / (h * 0.85)));
      }
      if (mock.current) mock.current.style.transform = `perspective(1600px) rotateX(${((1 - p) * 8).toFixed(2)}deg) scale(${(0.93 + 0.07 * p).toFixed(3)})`;
      if (glow.current) glow.current.style.transform = `translate3d(0, ${y * 0.4}px, 0)`;
    };
    const onScroll = () => { raf ||= requestAnimationFrame(apply); };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, []);
  return { text, mock, glow };
}

/** A thin accent bar along the top edge that fills as the page is read. */
export function ScrollProgress() {
  const bar = useRef(null);
  useEffect(() => {
    if (reduced()) return undefined;
    let raf = 0;
    const apply = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (bar.current) bar.current.style.transform = `scaleX(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`;
    };
    const onScroll = () => { raf ||= requestAnimationFrame(apply); };
    apply();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);
  return <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-50 h-[3px] origin-left scale-x-0 bg-accent" ref={bar} />;
}
