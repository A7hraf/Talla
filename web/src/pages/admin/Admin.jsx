import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../../api.js';
import { ErrorBox, Field, Icon, Logo, Modal, Spinner, Switch, useLoad, useToast } from '../../ui.jsx';
import { n, omr, ago } from '../../fmt.js';
import { FEATURES, FEATURE_KEYS, LIMITS, LIMIT_KEYS, AI_CAPS, AI_CAP_KEYS } from '../../../../shared/plans.js';
import Assistant from '../../components/Assistant.jsx';

const STATUS = { active: 'نشط', suspended: 'موقوف' };
const groupsOf = () => [...new Set(FEATURE_KEYS.map((k) => FEATURES[k].group))];

export function AdminLogin() {
  const nav = useNavigate(); const toast = useToast();
  const [f, setF] = useState({ email: '', password: '' }); const [busy, setBusy] = useState(false);
  const go = async (e) => { e.preventDefault(); setBusy(true); try { await api.post('/api/admin/login', f); nav('/admin'); } catch (x) { toast(x.message, 'err'); } finally { setBusy(false); } };
  return (
    <div className="admin-auth"><form className="tile" onSubmit={go}>
      <Logo size={56} /><h1>إدارة منصة طلّة</h1><p className="muted">لمالك المنصة فقط.</p>
      <Field label="البريد" id="ae"><input id="ae" className="input ltr" type="email" autoComplete="username" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="كلمة المرور" id="ap"><input id="ap" className="input ltr" type="password" autoComplete="current-password" required value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <button className="btn btn-primary btn-block" disabled={busy}>دخول</button>
    </form></div>
  );
}

export function AdminSetup() {
  const [sp] = useSearchParams(); const nav = useNavigate(); const toast = useToast();
  const token = sp.get('token') || '';
  const chk = useLoad(() => api.get('/api/admin/setup?token=' + encodeURIComponent(token)), [token]);
  const [f, setF] = useState({ name: '', email: '', password: '' });
  const go = async (e) => { e.preventDefault(); try { await api.post('/api/admin/setup', { ...f, token }); nav('/admin'); } catch (x) { toast(x.message, 'err'); } };
  if (!chk.data) return <Spinner />;
  if (!chk.data.needed) return <div className="admin-auth"><div className="tile"><h1>تم الإعداد</h1><p>يوجد مدير للمنصة. <a href="/admin/login">ادخل من هنا</a>.</p></div></div>;
  if (!chk.data.valid) return <div className="admin-auth"><div className="tile"><h1>رابط غير صالح</h1><p className="muted">الرابط منتهي أو غير صحيح. أعد تشغيل الخادم ليُطبع رابط جديد في السجل.</p></div></div>;
  return (
    <div className="admin-auth"><form className="tile" onSubmit={go}>
      <Logo size={56} /><h1>أنشئ حساب مدير المنصة</h1><p className="muted">هذا الحساب يرى كل المحلات ويتحكم بباقاتها والمساعد الذكي. يُستخدم الرابط مرة واحدة.</p>
      <Field label="الاسم" id="sn"><input id="sn" className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
      <Field label="البريد" id="se"><input id="se" className="input ltr" type="email" autoComplete="username" required value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
      <Field label="كلمة المرور (10 أحرف على الأقل)" id="sp"><input id="sp" className="input ltr" type="password" autoComplete="new-password" required minLength={10} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /></Field>
      <button className="btn btn-primary btn-block">أنشئ الحساب</button>
    </form></div>
  );
}

function Kpi({ l, v, icon }) { return <div className="admin-kpi"><span className="hint row" style={{ gap: 6 }}>{icon && <Icon name={icon} size={16} />}{l}</span><b className="num">{v}</b></div>; }

function Overview() {
  const d = useLoad(() => api.get('/api/admin/overview'), []);
  if (!d.data) return <Spinner />;
  const k = d.data.kpis;
  return (
    <div className="admin-grid">
      <Kpi l="المحلات" v={n(k.shops)} icon="store" /><Kpi l="نشطة آخر 30 يوماً" v={n(k.active_shops)} icon="bolt" /><Kpi l="جديدة آخر 30 يوماً" v={n(k.new_shops)} icon="plus" /><Kpi l="موقوفة" v={n(k.suspended)} icon="lock" />
      <Kpi l="الأعضاء في كل المحلات" v={n(k.members)} icon="users" /><Kpi l="الموظفون" v={n(k.staff)} icon="users" /><Kpi l="زيارات 30 يوماً" v={n(k.visits)} icon="chart" /><Kpi l="مبيعات 30 يوماً" v={omr(k.sales)} icon="chart" />
      <Kpi l="رسائل المساعد هذا الشهر" v={n(k.ai_messages)} icon="sparkle" /><Kpi l="رموز (tokens) هذا الشهر" v={n(k.ai_tokens)} icon="sparkle" />
      <section className="tile span-2"><h3>الباقات</h3>{d.data.plans.map((p) => <div key={p.plan} className="row" style={{ justifyContent: 'space-between', padding: '6px 0' }}><span>{p.plan}</span><b className="num">{p.n}</b></div>)}</section>
    </div>
  );
}

function ShopEditor({ shopId, plans, onClose, onSaved }) {
  const toast = useToast();
  const d = useLoad(() => api.get('/api/admin/shops/' + shopId), [shopId]);
  const [f, setF] = useState(null);
  useEffect(() => { if (d.data) setF({ plan: d.data.shop.plan, status: d.data.shop.status, overrides: { features: {}, limits: {}, ai: { caps: {} }, ...d.data.shop.overrides } }); }, [d.data]);
  if (!d.data || !f) return <Modal title="المحل" onClose={onClose}><Spinner /></Modal>;
  const plan = plans[f.plan];
  const o = f.overrides;
  const feat = (k) => (o.features && typeof o.features[k] === 'boolean' ? o.features[k] : plan.features[k]);
  const setFeat = (k, v) => setF({ ...f, overrides: { ...o, features: { ...o.features, [k]: v === plan.features[k] ? undefined : v } } });
  const limVal = (k) => (o.limits && k in o.limits && o.limits[k] !== undefined ? o.limits[k] : plan.limits[k]);
  const setLim = (k, v) => setF({ ...f, overrides: { ...o, limits: { ...o.limits, [k]: v } } });
  const ai = { ...plan.ai, ...(o.ai || {}), caps: { ...plan.ai.caps, ...((o.ai || {}).caps || {}) } };
  const setAi = (patch) => setF({ ...f, overrides: { ...o, ai: { ...(o.ai || {}), ...patch } } });
  const clean = (obj) => JSON.parse(JSON.stringify(obj));
  const save = async () => {
    try { await api.put('/api/admin/shops/' + shopId, { plan: f.plan, status: f.status, overrides: clean(o) }); toast('حُفظ'); onSaved(); } catch (x) { toast(x.message, 'err'); }
  };
  const u = d.data.usage, s = d.data.shop;
  return (
    <Modal title={s.name} onClose={onClose} width={860}>
      <div className="admin-shop">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <span className="chip">/{s.slug}</span>{d.data.owners.map((x) => <span key={x.email} className="chip ltr">{x.email}</span>)}<span className="hint">انضم {ago(s.created_at)}</span>
        </div>
        <div className="admin-usage">
          {[['الموظفون', u.staff, limVal('staff')], ['الفروع', u.branches, limVal('branches')], ['الأعضاء', u.customers, limVal('customers')], ['رسائل المساعد هذا الشهر', u.aiMessages, ai.monthlyMessages]].map(([l, v, m]) => (
            <div key={l}><span className="hint">{l}</span><b className="num">{n(v)}<span className="hint"> / {m == null ? '∞' : n(m)}</span></b>
              {m ? <div className="goal-bar"><span style={{ width: Math.min(100, (v / m) * 100) + '%', background: v >= m ? 'var(--bad)' : undefined }} /></div> : null}</div>
          ))}
        </div>
        <div className="grid-2">
          <Field label="الباقة" id="pl"><select id="pl" className="select" value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })}>{Object.entries(plans).map(([k, p]) => <option key={k} value={k}>{p.name}</option>)}</select></Field>
          <Field label="الحالة" id="stt"><select id="stt" className="select" value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}>{Object.entries(STATUS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        </div>
        <h3>الميزات <span className="hint">(المختلفة عن الباقة مميزة)</span></h3>
        <div className="admin-feats">
          {groupsOf().map((g) => (
            <div key={g} className="perm-group"><b>{g}</b>
              {FEATURE_KEYS.filter((k) => FEATURES[k].group === g).map((k) => (
                <div key={k} className={'perm-row' + (o.features && typeof o.features[k] === 'boolean' ? ' overridden' : '')}><span>{FEATURES[k].name}</span><Switch checked={feat(k)} onChange={(v) => setFeat(k, v)} label={FEATURES[k].name} /></div>
              ))}
            </div>
          ))}
        </div>
        <h3>الحدود <span className="hint">(اتركه فارغاً لغير محدود)</span></h3>
        <div className="grid-3">
          {LIMIT_KEYS.map((k) => <Field key={k} label={LIMITS[k].name} id={'l' + k}><input id={'l' + k} className="input ltr num" type="number" min="0" value={limVal(k) ?? ''} placeholder="∞" onChange={(e) => setLim(k, e.target.value === '' ? null : Number(e.target.value))} /></Field>)}
        </div>
        <h3>المساعد الذكي لهذا المحل</h3>
        <div className="perm-group">
          <div className="perm-row"><span>مفعّل</span><Switch checked={ai.enabled && feat('ai')} onChange={(v) => { setAi({ enabled: v }); if (v && !feat('ai')) setFeat('ai', true); }} label="تفعيل المساعد" /></div>
          <div className="perm-row"><span>يستطيع الموظفون استخدامه (حسب صلاحياتهم)</span><Switch checked={ai.staffAccess} onChange={(v) => setAi({ staffAccess: v })} label="الموظفون" /></div>
          <div className="perm-row"><span>الرسائل الشهرية</span><input className="input ltr num" style={{ width: 120, height: 36 }} type="number" min="0" value={ai.monthlyMessages ?? ''} placeholder="∞" onChange={(e) => setAi({ monthlyMessages: e.target.value === '' ? null : Number(e.target.value) })} /></div>
          {AI_CAP_KEYS.map((k) => <div key={k} className="perm-row"><span>{AI_CAPS[k].name}<span className="hint"> · {AI_CAPS[k].desc}</span></span><Switch checked={ai.caps[k]} onChange={(v) => setAi({ caps: { ...((o.ai || {}).caps || {}), [k]: v } })} label={AI_CAPS[k].name} /></div>)}
        </div>
        <div className="row sticky-save">
          <button className="btn btn-primary" onClick={save}>احفظ</button>
          <button className="btn btn-ghost" onClick={() => setF({ ...f, overrides: { features: {}, limits: {}, ai: { caps: {} } } })}>رجوع لإعدادات الباقة</button>
        </div>
      </div>
    </Modal>
  );
}

function Shops() {
  const [qs, setQs] = useState('');
  const d = useLoad(() => api.get('/api/admin/shops?q=' + encodeURIComponent(qs)), [qs]);
  const plans = useLoad(() => api.get('/api/admin/plans'), []);
  const [open, setOpen] = useState(null);
  if (d.error) return <ErrorBox text={d.error} />;
  return (
    <section className="tile" style={{ padding: 0 }}>
      <div className="row" style={{ padding: 16, gap: 10 }}><input className="input" style={{ maxWidth: 320 }} placeholder="ابحث باسم المحل" value={qs} onChange={(e) => setQs(e.target.value)} aria-label="بحث" /><span className="hint">{d.data ? d.data.shops.length + ' محل' : ''}</span></div>
      {!d.data ? <Spinner /> : (
        <div className="table-wrap"><table className="tbl">
          <thead><tr><th>المحل</th><th>صاحبه</th><th>الباقة</th><th>الحالة</th><th>الأعضاء</th><th>الموظفون</th><th>نشاط 30 يوماً</th><th>المساعد</th><th /></tr></thead>
          <tbody>{d.data.shops.map((s) => (
            <tr key={s.id}><td><b style={{ fontWeight: 600 }}>{s.name}</b><div className="hint ltr">/{s.slug}</div></td><td className="ltr hint">{s.owner_email}</td>
              <td><span className="chip">{plans.data ? (plans.data.plans[s.plan] || {}).name || s.plan : s.plan}</span></td>
              <td><span className={'chip ' + (s.status === 'active' ? 'chip-good' : 'chip-coral')}>{STATUS[s.status]}</span></td>
              <td className="num">{n(s.members)}</td><td className="num">{n(s.staff)}</td><td className="num">{n(s.activity)}</td><td className="num">{n(s.ai_messages || 0)}</td>
              <td><button className="btn btn-soft btn-sm" onClick={() => setOpen(s.id)}>إدارة</button></td></tr>))}
          </tbody>
        </table></div>
      )}
      {open && plans.data && <ShopEditor shopId={open} plans={plans.data.plans} onClose={() => setOpen(null)} onSaved={() => { setOpen(null); d.reload(); }} />}
    </section>
  );
}

function Plans() {
  const toast = useToast();
  const d = useLoad(() => api.get('/api/admin/plans'), []);
  const [p, setP] = useState(null);
  useEffect(() => { if (d.data) setP(d.data.plans); }, [d.data]);
  if (!p) return <Spinner />;
  const set = (k, path, v) => setP((cur) => { const x = JSON.parse(JSON.stringify(cur)); let o = x[k]; for (let i = 0; i < path.length - 1; i++) o = o[path[i]]; o[path[path.length - 1]] = v; return x; });
  const save = async () => { try { await api.put('/api/admin/plans', { plans: p }); toast('حُفظت الباقات وطُبّقت على كل المحلات'); d.reload(); } catch (x) { toast(x.message, 'err'); } };
  const keys = Object.keys(p);
  return (
    <section className="tile">
      <p className="muted" style={{ marginBottom: 12 }}>ما تحدده هنا يطبَّق على كل محل في الباقة، إلا ما عدّلته لمحل بعينه.</p>
      <div className="table-wrap"><table className="tbl plans-tbl">
        <thead><tr><th /> {keys.map((k) => <th key={k}><input className="input" style={{ height: 36, maxWidth: 140 }} value={p[k].name} onChange={(e) => set(k, ['name'], e.target.value)} aria-label="اسم الباقة" /></th>)}</tr></thead>
        <tbody>
          {FEATURE_KEYS.map((f) => <tr key={f}><td>{FEATURES[f].name}</td>{keys.map((k) => <td key={k}><Switch checked={p[k].features[f]} onChange={(v) => set(k, ['features', f], v)} label={FEATURES[f].name} /></td>)}</tr>)}
          {LIMIT_KEYS.map((l) => <tr key={l}><td>حد {LIMITS[l].name}</td>{keys.map((k) => <td key={k}><input className="input ltr num" style={{ height: 36, width: 100 }} type="number" min="0" placeholder="∞" value={p[k].limits[l] ?? ''} onChange={(e) => set(k, ['limits', l], e.target.value === '' ? null : Number(e.target.value))} aria-label={LIMITS[l].name} /></td>)}</tr>)}
          <tr><td>المساعد مفعّل</td>{keys.map((k) => <td key={k}><Switch checked={p[k].ai.enabled} onChange={(v) => set(k, ['ai', 'enabled'], v)} label="المساعد" /></td>)}</tr>
          <tr><td>رسائل المساعد شهرياً</td>{keys.map((k) => <td key={k}><input className="input ltr num" style={{ height: 36, width: 100 }} type="number" min="0" placeholder="∞" value={p[k].ai.monthlyMessages ?? ''} onChange={(e) => set(k, ['ai', 'monthlyMessages'], e.target.value === '' ? null : Number(e.target.value))} aria-label="رسائل" /></td>)}</tr>
          <tr><td>الموظفون يستخدمون المساعد</td>{keys.map((k) => <td key={k}><Switch checked={p[k].ai.staffAccess} onChange={(v) => set(k, ['ai', 'staffAccess'], v)} label="الموظفون" /></td>)}</tr>
          {AI_CAP_KEYS.map((c) => <tr key={c}><td>المساعد: {AI_CAPS[c].name}</td>{keys.map((k) => <td key={k}><Switch checked={p[k].ai.caps[c]} onChange={(v) => set(k, ['ai', 'caps', c], v)} label={AI_CAPS[c].name} /></td>)}</tr>)}
        </tbody>
      </table></div>
      <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={save}>احفظ الباقات</button>
    </section>
  );
}

function AiSettings() {
  const toast = useToast();
  const d = useLoad(() => api.get('/api/admin/ai'), []);
  const [f, setF] = useState(null); const [key, setKey] = useState(''); const [test, setTest] = useState(null); const [busy, setBusy] = useState(false);
  useEffect(() => { if (d.data) setF(d.data.settings); }, [d.data]);
  if (!f) return <Spinner />;
  const P = d.data.providers;
  const pick = (prov) => setF({ ...f, provider: prov, baseUrl: P[prov].baseUrl || f.baseUrl, model: P[prov].model || f.model });
  const save = async () => {
    try { const r = await api.put('/api/admin/ai', { enabled: f.enabled, provider: f.provider, baseUrl: f.baseUrl, model: f.model, temperature: Number(f.temperature), maxTokens: Number(f.maxTokens), ...(key ? { apiKey: key } : {}) }); setF(r.settings); setKey(''); toast('حُفظ'); } catch (x) { toast(x.message, 'err'); }
  };
  const runTest = async () => { setBusy(true); setTest(null); try { setTest(await api.post('/api/admin/ai/test')); } catch (x) { setTest({ ok: false, error: x.message }); } finally { setBusy(false); } };
  return (
    <div className="admin-grid">
      <section className="tile span-3" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}><h2>نموذج الذكاء الاصطناعي</h2><div className="row" style={{ gap: 8 }}><span>{f.enabled ? 'مفعّل' : 'متوقف'}</span><Switch checked={f.enabled} onChange={(v) => setF({ ...f, enabled: v })} label="تفعيل المساعد على المنصة" /></div></div>
        <p className="muted">المساعد يعمل بنموذج مفتوح الأوزان (gpt-oss أو Qwen أو Llama أو غيرها) عبر أي خدمة متوافقة مع OpenAI، أو على خادمك عبر Ollama. المفتاح يُحفظ مشفّراً ولا يظهر مرة أخرى.</p>
        <div className="prov-grid">{Object.entries(P).map(([k, p]) => <button key={k} type="button" className="prov" aria-pressed={f.provider === k} onClick={() => pick(k)}><b>{p.name}</b><span className="hint ltr">{p.baseUrl || '—'}</span></button>)}</div>
        <div className="grid-2">
          <Field label="عنوان الخدمة (Base URL)" id="bu"><input id="bu" className="input ltr" value={f.baseUrl} onChange={(e) => setF({ ...f, baseUrl: e.target.value })} /></Field>
          <Field label="النموذج" id="md"><input id="md" className="input ltr" list="models" value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} /><datalist id="models">{(P[f.provider].models || []).map((m) => <option key={m} value={m} />)}</datalist></Field>
          <Field label={'مفتاح الخدمة ' + (f.hasKey ? '(محفوظ، اكتب جديداً لتغييره)' : '')} id="ky"><input id="ky" className="input ltr" type="password" autoComplete="off" placeholder={f.hasKey ? '••••••••' : 'gsk_… أو sk-or-…'} value={key} onChange={(e) => setKey(e.target.value)} /></Field>
          <div className="grid-2"><Field label="الحرارة" id="tp"><input id="tp" className="input ltr num" type="number" step="0.1" min="0" max="1.5" value={f.temperature} onChange={(e) => setF({ ...f, temperature: e.target.value })} /></Field>
            <Field label="أقصى طول للرد" id="mt"><input id="mt" className="input ltr num" type="number" min="100" max="4000" value={f.maxTokens} onChange={(e) => setF({ ...f, maxTokens: e.target.value })} /></Field></div>
        </div>
        <div className="row" style={{ gap: 8 }}><button className="btn btn-primary" onClick={save}>احفظ</button><button className="btn btn-soft" onClick={runTest} disabled={busy}>{busy ? 'يختبر…' : 'اختبر الاتصال'}</button></div>
        {test && <div className={'ai-action ' + (test.ok ? 'done' : '')}>{test.ok ? <span>يعمل ✓ ({test.ms} ملّي ثانية) · الرد: «{test.reply}» · استدعاء الأدوات: {test.toolCalling ? 'مدعوم ✓' : 'لم يُستدعَ في الاختبار'}</span> : <span>لم ينجح: {test.error}{test.detail ? ' — ' + test.detail : ''}</span>}</div>}
      </section>
      <section className="tile span-3"><h3>الاستخدام هذا الشهر</h3>
        <div className="table-wrap"><table className="tbl"><thead><tr><th>المحل</th><th>رسائل</th><th>رموز داخلة</th><th>رموز خارجة</th></tr></thead>
          <tbody>{d.data.usage.map((x) => <tr key={x.scope}><td>{x.scope === '_platform' ? 'مدير المنصة' : x.name || x.scope}</td><td className="num">{n(x.messages)}</td><td className="num">{n(x.tokens_in)}</td><td className="num">{n(x.tokens_out)}</td></tr>)}</tbody></table></div>
      </section>
    </div>
  );
}

function Audit() {
  const d = useLoad(() => api.get('/api/admin/audit'), []);
  if (!d.data) return <Spinner />;
  return (
    <section className="tile" style={{ padding: 0 }}><div className="table-wrap"><table className="tbl">
      <thead><tr><th>الوقت</th><th>المدير</th><th>الإجراء</th><th>المحل</th><th>التفاصيل</th></tr></thead>
      <tbody>{d.data.audit.map((a) => <tr key={a.id}><td className="hint">{ago(a.created_at)}</td><td>{a.admin_name}</td><td>{a.action}</td><td>{a.shop || '—'}</td><td className="hint ltr" style={{ maxWidth: 360, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{a.detail ? JSON.stringify(a.detail) : ''}</td></tr>)}</tbody>
    </table></div></section>
  );
}

const TABS = [['overview', 'نظرة عامة', 'home'], ['shops', 'المحلات', 'store'], ['plans', 'الباقات', 'layers'], ['ai', 'الذكاء الاصطناعي', 'sparkle'], ['audit', 'السجل', 'shield']];
export default function Admin() {
  const nav = useNavigate();
  const me = useLoad(() => api.get('/api/admin/me'), []);
  const [tab, setTab] = useState(() => (window.location.hash || '#overview').slice(1));
  useEffect(() => { window.location.hash = tab; }, [tab]);
  const body = useMemo(() => ({ overview: <Overview />, shops: <Shops />, plans: <Plans />, ai: <AiSettings />, audit: <Audit /> }[tab] || <Overview />), [tab]);
  if (me.error) { nav('/admin/login'); return null; }
  if (!me.data) return <Spinner />;
  return (
    <div className="admin">
      <header className="admin-top">
        <div className="row" style={{ gap: 12 }}><Logo size={40} /><div><b>إدارة منصة طلّة</b><div className="hint">{me.data.admin.name}</div></div></div>
        <nav className="seg" aria-label="أقسام الإدارة">{TABS.map(([k, l, ic]) => <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)}><Icon name={ic} size={16} />{l}</button>)}</nav>
        <button className="btn btn-ghost btn-sm" onClick={async () => { await api.post('/api/admin/logout'); nav('/admin/login'); }}><Icon name="logout" size={16} />خروج</button>
      </header>
      <main className="admin-main">{body}</main>
      <Assistant variant="admin" />
    </div>
  );
}
