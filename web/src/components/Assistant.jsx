import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { Icon } from '../ui.jsx';
import { LOCALE } from '../i18n.js';

/** Very small, safe markdown: paragraphs, bullet lists, **bold**. Everything is rendered as text. */
function Rich({ text }) {
  const blocks = String(text || '').split(/\n{2,}/);
  const inline = (s, k) => s.split(/(\*\*[^*]+\*\*)/g).map((p, i) => (/^\*\*[^*]+\*\*$/.test(p) ? <b key={k + '-' + i}>{p.slice(2, -2)}</b> : <span key={k + '-' + i}>{p}</span>));
  return blocks.map((b, i) => {
    const lines = b.split('\n');
    if (lines.every((l) => /^\s*([-•*]|\d+[.)])\s+/.test(l))) return <ul key={i}>{lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*([-•*]|\d+[.)])\s+/, ''), j)}</li>)}</ul>;
    return <p key={i}>{lines.map((l, j) => <span key={j}>{inline(l, j)}{j < lines.length - 1 && <br />}</span>)}</p>;
  });
}

function ActionCard({ a, onDecide }) {
  const [busy, setBusy] = useState(false);
  const [state, setState] = useState(a.status || 'pending');
  const [err, setErr] = useState(null);
  const go = async (confirm) => {
    setBusy(true); setErr(null);
    try { const r = await api.post('/api/ai/actions/' + a.id, { confirm }); setState(r.status); onDecide && onDecide(r); } catch (x) { setErr(x.message); } finally { setBusy(false); }
  };
  return (
    <div className={'ai-action ' + state}>
      <div className="row" style={{ gap: 8, alignItems: 'flex-start' }}><Icon name={state === 'done' ? 'check' : 'sparkle'} size={18} /><span>{a.summary}</span></div>
      {state === 'pending' && <div className="row" style={{ gap: 8 }}><button className="btn btn-primary btn-sm" disabled={busy} onClick={() => go(true)}>تأكيد التنفيذ</button><button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => go(false)}>إلغاء</button></div>}
      {state === 'done' && <span className="chip chip-good">تم التنفيذ</span>}
      {state === 'cancelled' && <span className="chip">أُلغي</span>}
      {err && <span className="hint" style={{ color: 'var(--bad)' }}>{err}</span>}
    </div>
  );
}

/**
 * The assistant drawer. What it can see and do is decided on the server from the signed-in person
 * (owner, staff member or platform owner); this component only shows the conversation.
 */
export default function Assistant({ variant = 'console' }) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState(null);
  const [msgs, setMsgs] = useState([]);
  const [conv, setConv] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState(null);
  const end = useRef(null), input = useRef(null);
  useEffect(() => { api.get('/api/ai/status').then(setStatus).catch(() => setStatus({ ok: false, reason: 'off' })); }, []);
  useEffect(() => { if (end.current) end.current.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [msgs, busy]);
  useEffect(() => { if (open && input.current) input.current.focus(); }, [open]);
  useEffect(() => {
    const k = (e) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); setOpen((o) => !o); } if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  const sendRef = useRef(null);
  useEffect(() => {
    // other screens can hand the assistant a question: window.dispatchEvent(new CustomEvent('talla-ask', { detail: 'سؤال' }))
    const h = (e) => { setOpen(true); if (e.detail && sendRef.current) sendRef.current(String(e.detail)); };
    window.addEventListener('talla-ask', h); return () => window.removeEventListener('talla-ask', h);
  }, []);
  if (!status || (!status.ok && ['off', 'not_configured'].includes(status.reason) && variant !== 'admin')) return null;

  const send = async (t) => {
    const q = (t ?? text).trim(); if (!q || busy) return;
    setText(''); setMsgs((m) => [...m, { role: 'user', content: q }]); setBusy(true);
    try {
      const r = await api.post('/api/ai/chat', { text: q, conversationId: conv });
      setConv(r.conversationId);
      setMsgs((m) => [...m, { role: 'assistant', content: r.reply, actions: r.actions, tools: r.tools }]);
      setStatus((s) => ({ ...s, used: r.usage.used, limit: r.usage.limit }));
    } catch (x) { setMsgs((m) => [...m, { role: 'assistant', content: x.message || 'تعذّر الرد', error: true }]); } finally { setBusy(false); }
  };
  sendRef.current = send;
  const openConv = async (cid) => {
    const r = await api.get('/api/ai/conversations/' + cid);
    setConv(cid); setMsgs(r.conversation.messages.map((m) => ({ role: m.role, content: m.content, actions: m.actions }))); setList(null);
  };
  const showList = async () => setList((await api.get('/api/ai/conversations')).conversations);

  return (
    <>
      <button className={'ai-fab' + (variant === 'staff' ? ' ai-fab-staff' : '')} onClick={() => setOpen(true)} aria-label="المساعد الذكي (Ctrl+J)" title="المساعد الذكي (Ctrl+J)">
        <Icon name="sparkle" size={22} /><span>المساعد</span>
      </button>
      {open && (
        <div className="ai-wrap" role="dialog" aria-modal="true" aria-label="المساعد الذكي" onMouseDown={(e) => { if (e.target === e.currentTarget) setOpen(false); }}>
          <section className="ai-panel">
            <header className="ai-head">
              <div className="row" style={{ gap: 10 }}><span className="ai-orb" aria-hidden="true" /><div><b>مساعد طلّة</b><div className="hint">{status.ok ? (status.limit != null ? `استخدمت ${status.used} من ${status.limit} رسالة هذا الشهر` : 'بيانات محلك فقط، وضمن صلاحياتك') : status.message}</div></div></div>
              <div className="row" style={{ gap: 4 }}>
                <button className="icon-btn sm" title="محادثة جديدة" aria-label="محادثة جديدة" onClick={() => { setMsgs([]); setConv(null); setList(null); }}><Icon name="plus" size={16} /></button>
                <button className="icon-btn sm" title="المحادثات السابقة" aria-label="المحادثات السابقة" onClick={showList}><Icon name="layers" size={16} /></button>
                <button className="icon-btn sm" title="إغلاق" aria-label="إغلاق" onClick={() => setOpen(false)}><Icon name="x" size={16} /></button>
              </div>
            </header>
            <div className="ai-body" aria-live="polite">
              {list ? (
                <div className="ai-list">{list.length === 0 ? <p className="hint">لا توجد محادثات سابقة.</p> : list.map((c) => <button key={c.id} onClick={() => openConv(c.id)}><b>{c.title || 'محادثة'}</b><span className="hint">{new Date(c.updated_at).toLocaleDateString(LOCALE)}</span></button>)}</div>
              ) : msgs.length === 0 ? (
                <div className="ai-empty">
                  <span className="ai-orb big" aria-hidden="true" />
                  <h3>كيف أساعدك {status.name ? 'يا ' + status.name.split(' ')[0] : ''}؟</h3>
                  <p className="hint">{status.ok ? 'اسألني عن أرقام محلك، أو اطلب توصية، أو مهمة أنفّذها بعد تأكيدك.' : status.message}</p>
                  {status.ok && <div className="ai-sugs">{(status.suggestions || []).map((s) => <button key={s} onClick={() => (s.endsWith('…') ? (setText(s.replace('…', '')), input.current && input.current.focus()) : send(s))}>{s}</button>)}</div>}
                </div>
              ) : msgs.map((m, i) => (
                <div key={i} className={'ai-msg ' + m.role + (m.error ? ' err' : '')}>
                  <div className="ai-bubble"><Rich text={m.content} /></div>
                  {(m.actions || []).map((a) => <ActionCard key={a.id} a={a} />)}
                </div>
              ))}
              {busy && <div className="ai-msg assistant"><div className="ai-bubble ai-typing"><span /><span /><span /></div></div>}
              <div ref={end} />
            </div>
            <form className="ai-input" onSubmit={(e) => { e.preventDefault(); send(); }}>
              <textarea ref={input} rows={1} value={text} disabled={!status.ok} maxLength={1500} placeholder={status.ok ? 'اكتب سؤالك أو المهمة…' : status.message}
                onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} aria-label="رسالتك" />
              <button className="btn btn-primary" disabled={!status.ok || busy || !text.trim()} aria-label="إرسال"><Icon name="send" size={18} /></button>
            </form>
          </section>
        </div>
      )}
    </>
  );
}
