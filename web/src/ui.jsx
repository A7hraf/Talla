import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { LANG, setLang } from './i18n.js';

const ICONS = {
  home: 'M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  users: 'M16 20v-1a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v1M9.5 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M21 20v-1a4 4 0 0 0-3-3.87M15 4.13a3.5 3.5 0 0 1 0 6.75',
  mega: 'M3 11v2a1 1 0 0 0 1 1h3l5 4V6L7 10H4a1 1 0 0 0-1 1zM16 9a3 3 0 0 1 0 6M19 6a7 7 0 0 1 0 12',
  card: 'M3 6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2zM3 10h18M7 15h4',
  store: 'M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9a2.67 2.67 0 0 0 5.33 0 2.67 2.67 0 0 0 5.34 0A2.67 2.67 0 0 0 20 9M10 20v-5h4v5',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.6l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0-1.2-2.9H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.4 7l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 2.9-1.2V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0 1.2 2.9H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  plus: 'M12 5v14M5 12h14', x: 'M6 6l12 12M18 6 6 18', check: 'M5 12l5 5 9-10',
  wa: 'M4 20l1.3-3.9A8 8 0 1 1 8 19z', logout: 'M15 4h4a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-4M10 16l-4-4 4-4M6 12h10',
  download: 'M12 4v11M7 10l5 5 5-5M5 20h14', sparkle: 'M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z',
  chart: 'M4 20h16M7 16v-5M12 16V7M17 16v-8', redo: 'M15 14l5-5-5-5M20 9H10a6 6 0 0 0 0 12h3', trash: 'M4 7h16M10 11v6M14 11v6M5 7l1 13a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1l1-13M9 7V4h6v3',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6', eyeOff: 'M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.2M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.7 9.7 0 0 0 4.4-1M9.9 9.9a3 3 0 0 0 4.2 4.2',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z', shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z', lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4', unlock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 7.5-2',
  rotate: 'M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5', alignC: 'M12 3v18M7 7h10v4H7zM5 14h14v4H5z', alignM: 'M3 12h18M7 7h4v10H7zM14 5h4v14h-4z', crown: 'M3 8l4 4 5-7 5 7 4-4-2 11H5z', bolt: 'M13 2L4 14h7l-1 8 9-12h-7z',
  up: 'M12 19V5M5 12l7-7 7 7', down: 'M12 5v14M19 12l-7 7-7-7', layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5', flip: 'M12 3v18M4 7l4 5-4 5zM20 7l-4 5 4 5z', grid: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z', undo: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8-4.3-4.1 5.9-.9z', share: 'M8 12a2.5 2.5 0 1 1 0-.1M18 6a2.5 2.5 0 1 1 0-.1M18 18a2.5 2.5 0 1 1 0-.1M10.3 10.8l5.4-3.3M10.3 13.2l5.4 3.3',
  cake: 'M4 20h16M5 20v-7h14v7M5 16c2 1.5 3.5 1.5 5 0s3.5-1.5 5 0 3 1.5 4 0M12 13V9M12 6.5c-.8-1-.8-2 0-3 .8 1 .8 2 0 3z',
  gift: 'M4 11h16v9H4zM3 7h18v4H3zM12 7v13M12 7S10 3 7.5 4 9 7 12 7zm0 0s2-4 4.5-3S15 7 12 7z',
  alert: 'M12 9v4M12 17h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  copy: 'M9 9h10v10H9zM5 15V5h10', chevron: 'M15 6l-6 6 6 6', camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
  edit: 'M4 20h4L19 9l-4-4L4 16zM14 6l4 4',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM3.6 9h16.8M3.6 15h16.8M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z'
};

export function Icon({ name, size = 22, stroke = 1.9, ...rest }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-icon={name} {...rest}>
      <path d={ICONS[name] || ''} />
    </svg>
  );
}

export function Logo({ size = 48, inverted = false }) {
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label="طلّة">
      <path fill={inverted ? '#FFFFFF' : '#0E7C7B'} d="M50.00 10.00 A13.84 13.84 0 0 1 73.51 17.64 A13.84 13.84 0 0 1 88.04 37.64 A13.84 13.84 0 0 1 88.04 62.36 A13.84 13.84 0 0 1 73.51 82.36 A13.84 13.84 0 0 1 50.00 90.00 A13.84 13.84 0 0 1 26.49 82.36 A13.84 13.84 0 0 1 11.96 62.36 A13.84 13.84 0 0 1 11.96 37.64 A13.84 13.84 0 0 1 26.49 17.64 A13.84 13.84 0 0 1 50.00 10.00 Z" />
      <rect x="34" y="34" width="11" height="11" rx="3.8" fill={inverted ? '#0E7C7B' : '#FFFFFF'} />
      <rect x="55" y="34" width="11" height="11" rx="3.8" fill={inverted ? '#0E7C7B' : '#FFFFFF'} />
      <path fill="none" stroke="#FFB627" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" d="M33 53 V56 A8.5 8.5 0 0 0 50 56 V54 M50 56 A8.5 8.5 0 0 0 67 56 V49" />
    </svg>
  );
}

export function Wordmark({ size = 30, color = 'var(--ink)' }) {
  return <span className="display" style={{ fontWeight: 800, fontSize: size, color, lineHeight: 1 }}>طلّة</span>;
}

export const Spinner = () => <div className="center" style={{ padding: 40 }}><div className="spinner" role="status" aria-label="جارٍ التحميل" /></div>;

export function Switch({ checked, onChange, label }) {
  return <button type="button" role="switch" aria-checked={checked ? 'true' : 'false'} aria-label={label} className="switch" onClick={() => onChange(!checked)} />;
}

export function Field({ label, hint, error, children, id }) {
  return (
    <div className="field">
      {label && <label htmlFor={id}>{label}</label>}
      {children}
      {error ? <span className="error-text" id={id ? id + '-err' : undefined}>{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

export function Modal({ title, onClose, children, width }) {
  const ref = useRef(null);
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    const first = ref.current && ref.current.querySelector('input, select, textarea, button');
    if (first) first.focus();
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref} style={width ? { width } : undefined}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2>{title}</h2><button className="icon-btn" onClick={onClose} aria-label="إغلاق"><Icon name="x" /></button></div>
        {children}
      </div>
    </div>
  );
}

export function Drawer({ title, onClose, children }) {
  useEffect(() => {
    const k = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <>
      <div className="drawer-back" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title}>{children}</aside>
    </>
  );
}

const ToastCtx = createContext(() => {});
export function ToastProvider({ children }) {
  const [items, setItems] = useState([]);
  const push = useCallback((text, kind = 'ok') => {
    const id = Math.random();
    setItems((s) => [...s.slice(-2), { id, text, kind }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 4000);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="toasts" aria-live="polite" role="status">
        {items.map((t) => (
          <div key={t.id} className={'toast' + (t.kind === 'err' ? ' err' : '')}>
            <Icon name={t.kind === 'err' ? 'alert' : 'check'} size={18} />
            <span style={{ flex: 1 }}>{t.text}</span>
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  );
}
export const useToast = () => useContext(ToastCtx);

/** Small hook: load data, expose reload, keep error text. */
export function useLoad(fn, deps = []) {
  const [state, set] = useState({ data: null, error: null, loading: true });
  const load = useCallback(async () => {
    set((s) => ({ ...s, loading: true }));
    try { set({ data: await fn(), error: null, loading: false }); } catch (e) { set({ data: null, error: e.message, loading: false }); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { load(); }, [load]);
  return { ...state, reload: load, setData: (d) => set((s) => ({ ...s, data: typeof d === 'function' ? d(s.data) : d })) };
}

export function ErrorBox({ text, onRetry }) {
  return (
    <div className="tile empty">
      <span className="empty-ic" aria-hidden="true"><Icon name="alert" size={24} /></span>
      <h3>تعذّر التحميل</h3>
      <p className="muted">{text}</p>
      {onRetry && <button className="btn btn-soft btn-sm" onClick={onRetry}>حاول مرة أخرى</button>}
    </div>
  );
}

export function StampDots({ filled, total }) {
  return <span className="dots" aria-label={filled + ' من ' + total}>{Array.from({ length: total }, (_, i) => <span key={i} className={i < filled ? 'on' : ''} />)}</span>;
}

export function MerchantBadge({ letter, color, size = 40, radius = '50%' }) {
  return <span aria-hidden="true" className="display" style={{ width: size, height: size, borderRadius: radius, background: color || '#FF6B5B', color: '#fff', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: size * 0.52, flexShrink: 0 }}>{letter}</span>;
}

/** Switches the whole app between Arabic and English. Each label is written in its own language, so it is never translated. */
export function LangSwitch({ dark = false, compact = false, className = '' }) {
  const other = LANG === 'en' ? 'ar' : 'en';
  const label = other === 'en' ? 'English' : /* no-i18n */ 'العربية';
  return (
    <button type="button" className={'lang-switch' + (dark ? ' dark' : '') + (className ? ' ' + className : '')} onClick={() => setLang(other)}
      lang={other} dir={other === 'en' ? 'ltr' : 'rtl'} aria-label={other === 'en' ? 'Switch to English' : /* no-i18n */ 'التبديل إلى العربية'}>
      {compact ? <b className="lang-code">{other === 'en' ? 'EN' : /* no-i18n */ 'ع'}</b> : <><Icon name="globe" size={16} /><span>{label}</span></>}
    </button>
  );
}
