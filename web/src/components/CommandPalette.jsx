import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { Icon } from '../ui.jsx';

/** Ctrl+K: one box to jump anywhere, find a customer, start a task or ask the assistant. */
export default function CommandPalette({ pages, actions = [], aiOn }) {
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [people, setPeople] = useState([]);
  const [i, setI] = useState(0);
  const input = useRef(null);

  useEffect(() => {
    const k = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setOpen((o) => !o); }
      else if (e.key === 'Escape') setOpen(false);
    };
    const o = () => setOpen(true);
    window.addEventListener('keydown', k); window.addEventListener('talla-palette', o);
    return () => { window.removeEventListener('keydown', k); window.removeEventListener('talla-palette', o); };
  }, []);
  useEffect(() => { if (open) { setQ(''); setPeople([]); setI(0); setTimeout(() => input.current && input.current.focus(), 10); } }, [open]);
  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) { setPeople([]); return undefined; }
    const h = setTimeout(() => api.get('/api/console/customers?q=' + encodeURIComponent(t) + '&page=1').then((r) => setPeople(r.customers.slice(0, 5))).catch(() => setPeople([])), 180);
    return () => clearTimeout(h);
  }, [q]);

  const items = useMemo(() => {
    const t = q.trim(), has = (s) => !t || s.includes(t);
    const out = [];
    for (const [to, icon, label] of pages) if (has(label)) out.push({ k: 'p' + to, icon, label, hint: 'صفحة', run: () => nav(to) });
    for (const a of actions) if (has(a.label)) out.push({ k: 'a' + a.label, icon: a.icon, label: a.label, hint: 'إجراء', run: () => nav(a.to) });
    for (const c of people) out.push({ k: 'c' + c.id, icon: 'users', label: c.name, hint: (c.code || '') + ' · ' + (c.stamps ?? 0) + ' أختام', run: () => nav('/app/customers?open=' + c.id) });
    if (t && aiOn) out.push({ k: 'ai', icon: 'sparkle', label: 'اسأل المساعد: «' + t + '»', hint: 'Enter', run: () => window.dispatchEvent(new CustomEvent('talla-ask', { detail: t })) });
    return out;
  }, [q, pages, actions, people, aiOn, nav]);
  useEffect(() => { if (i >= items.length) setI(Math.max(0, items.length - 1)); }, [items.length, i]);

  if (!open) return null;
  const go = (it) => { setOpen(false); it.run(); };
  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setI((x) => Math.min(items.length - 1, x + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setI((x) => Math.max(0, x - 1)); }
    if (e.key === 'Enter' && items[i]) { e.preventDefault(); go(items[i]); }
  };
  return (
    <div className="cmdk-back" onMouseDown={(e) => e.target === e.currentTarget && setOpen(false)}>
      <div className="cmdk" role="dialog" aria-modal="true" aria-label="بحث سريع">
        <div className="cmdk-in"><Icon name="search" size={18} />
          <input ref={input} value={q} onChange={(e) => { setQ(e.target.value); setI(0); }} onKeyDown={onKey} placeholder="اذهب إلى صفحة، ابحث عن عميل، أو اسأل المساعد…" aria-label="بحث" role="combobox" aria-expanded="true" aria-controls="cmdk-list" aria-activedescendant={items[i] ? 'cmdk-' + i : undefined} />
          <kbd>Esc</kbd>
        </div>
        <ul className="cmdk-list" id="cmdk-list" role="listbox">
          {items.map((it, n) => (
            <li key={it.k} id={'cmdk-' + n} role="option" aria-selected={n === i} className={n === i ? 'on' : ''} onMouseEnter={() => setI(n)} onMouseDown={(e) => { e.preventDefault(); go(it); }}>
              <span className="cmdk-ic"><Icon name={it.icon} size={17} /></span><b>{it.label}</b><span className="hint">{it.hint}</span>
            </li>
          ))}
          {!items.length && <li className="cmdk-empty">لا نتائج. جرّب اسم عميل أو رقم هاتفه.</li>}
        </ul>
        <div className="cmdk-foot hint"><span><kbd>↑</kbd><kbd>↓</kbd> للتنقل</span><span><kbd>Enter</kbd> للفتح</span><span><kbd>Ctrl</kbd>+<kbd>J</kbd> المساعد</span></div>
      </div>
    </div>
  );
}
