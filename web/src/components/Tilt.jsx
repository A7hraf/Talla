import { useEffect, useRef, useState } from 'react';

/** Tilts the card toward the pointer (or the phone's motion) and moves its light reflection, like holding a metal card. */
export default function Tilt({ children, max = 9 }) {
  const ref = useRef(null);
  const [live, setLive] = useState(false);
  const set = (px, py) => {
    const el = ref.current; if (!el) return;
    const inner = el.firstChild;
    inner.style.transform = `rotateX(${((0.5 - py) * max).toFixed(2)}deg) rotateY(${((px - 0.5) * max).toFixed(2)}deg)`;
    el.querySelectorAll('.cv-card').forEach((c) => { c.style.setProperty('--gx', (px * 100).toFixed(1) + '%'); c.style.setProperty('--gy', (py * 100).toFixed(1) + '%'); });
  };
  const reset = () => { setLive(false); const el = ref.current; if (el) el.firstChild.style.transform = ''; };
  useEffect(() => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const onTilt = (e) => { if (e.gamma == null || e.beta == null) return; set(Math.max(0, Math.min(1, 0.5 + e.gamma / 50)), Math.max(0, Math.min(1, 0.5 + (e.beta - 40) / 60))); };
    window.addEventListener('deviceorientation', onTilt);
    return () => window.removeEventListener('deviceorientation', onTilt);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div ref={ref} className={'tilt' + (live ? ' live' : '')}
      onPointerMove={(e) => { if (e.pointerType === 'touch') return; const r = e.currentTarget.getBoundingClientRect(); setLive(true); set((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }}
      onPointerLeave={reset}>
      <div className="tilt-in">{children}</div>
    </div>
  );
}
