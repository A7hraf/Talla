import { useState } from 'react';
import { api } from '../../api.js';
import { ErrorBox, Field, Icon, Modal, Spinner, Switch, useLoad, useToast } from '../../ui.jsx';
import { ago, n } from '../../fmt.js';
import { STAFF_PERMS, STAFF_PERM_KEYS, ROLE_PERMS } from '../../../../shared/plans.js';

export default function Team() {
  const toast = useToast();
  const br = useLoad(() => api.get('/api/console/branches'), []);
  const st = useLoad(() => api.get('/api/console/staff'), []);
  const [permsFor, setPermsFor] = useState(null);
  const [branchForm, setBranchForm] = useState(null);
  const [staffForm, setStaffForm] = useState(null);
  const [creds, setCreds] = useState(null);
  const [loginFor, setLoginFor] = useState(null);
  const [confirmReset, setConfirmReset] = useState(null);
  if (br.error || st.error) return <ErrorBox text={br.error || st.error} onRetry={() => { br.reload(); st.reload(); }} />;
  if (!br.data || !st.data) return <Spinner />;
  const branches = br.data.branches;
  const saveStaff = async (s, patch) => {
    try { await api.put('/api/console/staff/' + s.id, { name: s.name, phone: s.phone, role: s.role, branchId: s.branch_id, active: s.active, ...patch }); st.reload(); toast('حُفظ ' + s.name); } catch (x) { toast(x.message, 'err'); }
  };
  const resetPassword = async (s) => {
    try { const r = await api.post('/api/console/staff/' + s.id + '/reset-password', {}); setConfirmReset(null); setCreds({ name: s.name, username: r.staff.username, password: r.password }); } catch (x) { toast(x.message, 'err'); }
  };
  const flaggedStaff = st.data.staff.filter((s) => s.flagged > 0);
  return (
    <>
      <div className="page-head">
        <div><h1>الفروع والفريق</h1><p className="muted">لكل موظف اسم مستخدم وكلمة مرور خاصة به، وكل ختم أو استبدال يُسجَّل باسمه وفرعه.</p></div>
        <div className="row"><button className="btn btn-soft" onClick={() => setBranchForm({})}><Icon name="plus" size={18} />فرع</button><button className="btn btn-primary" onClick={() => setStaffForm({})}><Icon name="plus" size={18} />موظف</button></div>
      </div>
      {flaggedStaff.map((s) => (
        <div key={s.id} className="tile tile-blush row" role="alert" style={{ padding: '16px 20px' }}>
          <Icon name="alert" /><div style={{ flex: 1 }}><b>نشاط غير معتاد من {s.name}</b><p style={{ fontSize: 14 }}>{s.flagged} أختام بدون فاتورة خلال ساعة في آخر 7 أيام. المعتاد ختم واحد مع كل فاتورة.</p></div>
          <button className="btn btn-soft btn-sm" onClick={() => saveStaff(s, { active: false })}>أوقف الحساب</button>
        </div>
      ))}
      <div className="bento">
        {branches.map((b, i) => (
          <article key={b.id} className="tile span-4" style={{ minHeight: 230, display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}><span className="row" style={{ gap: 10 }}><span className="stat-ic"><Icon name="store" size={18} /></span><h2>{b.name}</h2></span>{!b.active && <span className="chip">مغلق</span>}</div>
            <p style={{ color: 'var(--ink-2)', fontSize: 14 }}>{b.address || 'بدون عنوان'}</p>
            <div className="row num" style={{ gap: 22, marginTop: 6 }}>
              <div><div className="display" style={{ fontWeight: 600, fontSize: 28 }}>{n(b.today)}</div><div className="hint">زيارة اليوم</div></div>
              <div><div className="display" style={{ fontWeight: 600, fontSize: 28 }}>{n(b.staff_count)}</div><div className="hint">موظفين</div></div>
            </div>
            <p className="hint" style={{ marginTop: 'auto' }}>{b.lat != null ? 'تنبيه «قريب منك» مفعّل على بعد ' + b.notify_radius + ' م' : 'أضف موقع الفرع لتفعيل تنبيه «قريب منك»'}</p>
            <div className="row" style={{ position: 'relative', zIndex: 1 }}>
              <button className="btn btn-soft btn-sm" onClick={() => setBranchForm(b)}><Icon name="edit" size={16} />تعديل</button>
              {b.lat != null && <a className="btn btn-ghost btn-sm" href={'https://maps.google.com/?q=' + b.lat + ',' + b.lng} target="_blank" rel="noopener"><Icon name="pin" size={16} />الخريطة</a>}
            </div>
            <img className="tile-3d" src="/img/store.png" alt="" style={{ left: 14, top: 18, width: 92 }} />
          </article>
        ))}
      </div>
      <section className="tile" style={{ padding: 0 }}>
        <div className="row" style={{ justifyContent: 'space-between', padding: '20px 22px 4px', flexWrap: 'wrap', gap: 8 }}>
          <h2>الموظفون</h2>
          {st.data.limit != null && <span className={'chip ' + (st.data.active >= st.data.limit ? 'chip-coral' : 'chip-good')}>{st.data.active} من {st.data.limit} موظف في باقتك</span>}
        </div>
        {st.data.staff.length === 0 ? <div className="empty"><span className="empty-ic" aria-hidden="true"><Icon name="users" size={24} /></span><h3>لا يوجد موظفون بعد</h3><p className="muted">أضف الكاشير ليحصل على اسم مستخدم وكلمة مرور خاصة به.</p></div> : (
          <div className="table-wrap"><table className="tbl">
            <thead><tr><th>الموظف</th><th>الصلاحية</th><th>الفرع</th><th>عمليات اليوم</th><th>مفعّل</th><th><span className="sr">إجراءات</span></th></tr></thead>
            <tbody>{st.data.staff.map((s) => (
              <tr key={s.id} style={s.flagged ? { background: '#FFF6F4' } : undefined}>
                <td><div className="row" style={{ gap: 10 }}><span className="avatar" style={{ background: 'var(--teal-xl)', color: 'var(--teal-d)', opacity: s.active ? 1 : 0.5 }}>{s.name[0]}</span><span><b style={{ display: 'block', fontWeight: 600 }}>{s.name}</b><span className="hint ltr" style={{ display: 'block', textAlign: 'start' }}>{s.username || '—'}</span><span className="hint">{s.locked_until && new Date(s.locked_until) > new Date() ? 'مقفل مؤقتاً بعد محاولات خاطئة' : s.last_seen_at ? 'آخر دخول ' + ago(s.last_seen_at) : 'لم يدخل بعد'}</span></span></div></td>
                <td><select className="select" style={{ height: 40, width: 130 }} aria-label={'صلاحية ' + s.name} value={s.role} onChange={(e) => saveStaff(s, { role: e.target.value })}><option value="cashier">كاشير</option><option value="manager">مدير فرع</option></select></td>
                <td><select className="select" style={{ height: 40, width: 150 }} aria-label={'فرع ' + s.name} value={s.branch_id || ''} onChange={(e) => saveStaff(s, { branchId: e.target.value || null })}><option value="">كل الفروع</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></td>
                <td className="num">{n(s.today)}{s.flagged > 0 && <span className="chip chip-coral" style={{ marginInlineStart: 8 }}>{s.flagged} مشبوه</span>}</td>
                <td><Switch checked={s.active} onChange={(v) => saveStaff(s, { active: v })} label={'تفعيل ' + s.name} /></td>
                <td className="row" style={{ gap: 6 }}><button className="btn btn-soft btn-sm" onClick={() => setPermsFor(s)}><Icon name="shield" size={15} />الصلاحيات</button>{s.username ? <button className="btn btn-ghost btn-sm" onClick={() => setConfirmReset(s)}><Icon name="lock" size={15} />كلمة مرور جديدة</button> : <button className="btn btn-primary btn-sm" onClick={() => setLoginFor(s)}><Icon name="lock" size={15} />أنشئ بيانات الدخول</button>}</td>
              </tr>))}
            </tbody>
          </table></div>
        )}
      </section>
      {branchForm && <BranchForm b={branchForm} onClose={() => setBranchForm(null)} onSaved={() => { setBranchForm(null); br.reload(); }} />}
      {permsFor && <PermsEditor s={permsFor} onClose={() => setPermsFor(null)} onSave={async (perms) => { await saveStaff(permsFor, { permissions: perms }); setPermsFor(null); }} />}
      {staffForm && <StaffForm branches={branches} onClose={() => setStaffForm(null)} onSaved={(r) => { setStaffForm(null); st.reload(); setCreds({ name: r.staff.name, username: r.staff.username, password: r.password }); }} />}
      {loginFor && <LoginForm s={loginFor} onClose={() => setLoginFor(null)} onSaved={(c) => { setLoginFor(null); st.reload(); setCreds(c); }} />}
      {confirmReset && (
        <Modal title={'كلمة مرور جديدة لـ ' + confirmReset.name + '؟'} onClose={() => setConfirmReset(null)}>
          <p>تتوقف كلمة المرور الحالية فوراً، ويخرج {confirmReset.name} من كل الأجهزة. يدخل بكلمة مؤقتة ثم يختار كلمته.</p>
          <div className="row"><button className="btn btn-danger" onClick={() => resetPassword(confirmReset)}>أصدر كلمة مؤقتة</button><button className="btn btn-ghost" onClick={() => setConfirmReset(null)}>إلغاء</button></div>
        </Modal>
      )}
      {creds && <CredsModal c={creds} onClose={() => setCreds(null)} />}
    </>
  );
}

function BranchForm({ b, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ name: b.name || '', address: b.address || '', lat: b.lat ?? '', lng: b.lng ?? '', notifyRadius: b.notify_radius || 150, notifyText: b.notify_text || '', active: b.active ?? true });
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const locate = () => navigator.geolocation && navigator.geolocation.getCurrentPosition((p) => setF((s) => ({ ...s, lat: p.coords.latitude.toFixed(6), lng: p.coords.longitude.toFixed(6) })), () => toast('لم نتمكن من تحديد الموقع. اكتبه يدوياً.', 'err'));
  const save = async (e) => {
    e.preventDefault();
    const body = { ...f, lat: f.lat === '' ? null : Number(f.lat), lng: f.lng === '' ? null : Number(f.lng), notifyRadius: Number(f.notifyRadius) };
    try { b.id ? await api.put('/api/console/branches/' + b.id, body) : await api.post('/api/console/branches', body); toast('حُفظ فرع ' + f.name); onSaved(); } catch (x) { toast(x.message, 'err'); }
  };
  return (
    <Modal title={b.id ? 'تعديل ' + b.name : 'فرع جديد'} onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="اسم الفرع" id="bn"><input id="bn" className="input" required minLength={2} value={f.name} onChange={set('name')} /></Field>
        <Field label="العنوان" id="ba"><input id="ba" className="input" value={f.address} onChange={set('address')} /></Field>
        <div className="grid-2">
          <Field label="خط العرض" id="blat"><input id="blat" className="input ltr num" value={f.lat} onChange={set('lat')} placeholder="23.6142" /></Field>
          <Field label="خط الطول" id="blng"><input id="blng" className="input ltr num" value={f.lng} onChange={set('lng')} placeholder="58.4753" /></Field>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" style={{ alignSelf: 'flex-start' }} onClick={locate}><Icon name="pin" size={16} />استخدم موقعي الحالي</button>
        <Field label={'نطاق تنبيه «قريب منك»: ' + f.notifyRadius + ' م'} id="br"><input id="br" type="range" min="50" max="500" step="25" value={f.notifyRadius} onChange={set('notifyRadius')} style={{ accentColor: '#0E7C7B' }} /></Field>
        <Field label="نص التنبيه" id="bt" hint="يظهر على شاشة قفل العميل عندما يقترب من الفرع"><input id="bt" className="input" maxLength={80} value={f.notifyText} onChange={set('notifyText')} placeholder="أنت قريب منا، طلّة؟" /></Field>
        <div className="row" style={{ justifyContent: 'space-between' }}><span>الفرع مفتوح</span><Switch checked={f.active} onChange={(v) => setF({ ...f, active: v })} label="الفرع مفتوح" /></div>
        <div className="row"><button className="btn btn-primary">احفظ</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

function StaffForm({ branches, onClose, onSaved }) {
  const toast = useToast();
  const [f, setF] = useState({ name: '', username: '', phone: '', role: 'cashier', branchId: branches[0] ? branches[0].id : null, active: true });
  const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try { onSaved(await api.post('/api/console/staff', { ...f, username: f.username.trim().toLowerCase() })); } catch (x) { setErr(x.message); }
  };
  return (
    <Modal title="موظف جديد" onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="الاسم" id="sn"><input id="sn" className="input" required minLength={2} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
        <div className="grid-2">
          <Field label="اسم المستخدم" id="su" hint="بالإنجليزية، مثل salem.alwaha"><input id="su" className="input ltr" required pattern="[a-zA-Z0-9][a-zA-Z0-9._\-]{2,31}" autoCapitalize="none" spellCheck="false" value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></Field>
          <Field label="الهاتف" id="sp" hint="اختياري"><input id="sp" className="input ltr num" inputMode="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
        </div>
        <div className="grid-2">
          <Field label="الصلاحية" id="sr"><select id="sr" className="select" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })}><option value="cashier">كاشير</option><option value="manager">مدير فرع</option></select></Field>
          <Field label="الفرع" id="sb"><select id="sb" className="select" value={f.branchId || ''} onChange={(e) => setF({ ...f, branchId: e.target.value || null })}><option value="">كل الفروع</option>{branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></Field>
        </div>
        <p className="hint">نُصدر له كلمة مرور مؤقتة تظهر لك مرة واحدة، ويختار كلمته عند أول دخول.</p>
        {err && <p className="error-text" role="alert">{err}</p>}
        <div className="row"><button className="btn btn-primary">أضف الموظف</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

/** The owner picks exactly what an employee may do, on the cashier screen and with the assistant. */
function PermsEditor({ s, onClose, onSave }) {
  const [p, setP] = useState({ ...s.perms });
  const groups = [...new Set(STAFF_PERM_KEYS.map((k) => STAFF_PERMS[k].group))];
  const base = ROLE_PERMS[s.role] || ROLE_PERMS.cashier;
  return (
    <Modal title={'صلاحيات ' + s.name} onClose={onClose}>
      <p className="hint" style={{ marginTop: -6 }}>تبدأ من صلاحيات دور «{s.role === 'manager' ? 'مدير فرع' : 'كاشير'}»، ويمكنك تغيير أي منها. المساعد الذكي يلتزم بها أيضاً: لا يرى الموظف عبر المساعد ما لا يراه بنفسه.</p>
      <div className="perm-groups">
        {groups.map((g) => (
          <div key={g} className="perm-group">
            <b>{g}</b>
            {STAFF_PERM_KEYS.filter((k) => STAFF_PERMS[k].group === g).map((k) => (
              <div key={k} className="perm-row">
                <span>{STAFF_PERMS[k].name}{p[k] !== base[k] && <span className="hint"> (معدّلة)</span>}</span>
                <Switch checked={Boolean(p[k])} onChange={(v) => setP({ ...p, [k]: v })} label={STAFF_PERMS[k].name} />
              </div>
            ))}
          </div>
        ))}
      </div>
      <div className="row" style={{ marginTop: 14, gap: 8, flexWrap: 'wrap' }}>
        <button className="btn btn-primary" onClick={() => onSave(Object.fromEntries(STAFF_PERM_KEYS.filter((k) => p[k] !== base[k]).map((k) => [k, p[k]])))}>احفظ الصلاحيات</button>
        <button className="btn btn-ghost" onClick={() => setP({ ...base })}>رجوع لصلاحيات الدور</button>
      </div>
    </Modal>
  );
}

/** Staff from before usernames: give them a login. */
function LoginForm({ s, onClose, onSaved }) {
  const [u, setU] = useState('');
  const [err, setErr] = useState('');
  const save = async (e) => {
    e.preventDefault(); setErr('');
    try {
      await api.put('/api/console/staff/' + s.id, { name: s.name, phone: s.phone, role: s.role, branchId: s.branch_id, active: s.active, username: u.trim().toLowerCase() });
      const r = await api.post('/api/console/staff/' + s.id + '/reset-password', {});
      onSaved({ name: s.name, username: r.staff.username, password: r.password });
    } catch (x) { setErr(x.message); }
  };
  return (
    <Modal title={'بيانات دخول ' + s.name} onClose={onClose}>
      <form onSubmit={save} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <Field label="اسم المستخدم" id="lu" hint="بالإنجليزية، 3 أحرف على الأقل"><input id="lu" className="input ltr" required autoCapitalize="none" spellCheck="false" value={u} onChange={(e) => setU(e.target.value)} /></Field>
        {err && <p className="error-text" role="alert">{err}</p>}
        <div className="row"><button className="btn btn-primary">أنشئ بيانات الدخول</button><button type="button" className="btn btn-ghost" onClick={onClose}>إلغاء</button></div>
      </form>
    </Modal>
  );
}

/** Shown once: the employee's username and temporary password. */
export function CredsModal({ c, onClose, title, where = '/staff' }) {
  const toast = useToast();
  const copy = (t) => { try { navigator.clipboard.writeText(t); toast('نُسخ'); } catch { /* no clipboard */ } };
  const url = window.location.origin + where;
  return (
    <Modal title={title || 'بيانات دخول ' + c.name} onClose={onClose}>
      <p className="muted">سلّمها له الآن. كلمة المرور المؤقتة لا تظهر مرة أخرى، وسيُطلب منه تغييرها عند أول دخول.</p>
      <div className="cred-box">
        <span className="hint">{c.username ? 'اسم المستخدم' : 'البريد'}</span><b>{c.username || c.email}</b><button type="button" className="icon-btn" aria-label="انسخ" onClick={() => copy(c.username || c.email)}><Icon name="copy" size={16} /></button>
        <span className="hint">كلمة المرور</span><b>{c.password}</b><button type="button" className="icon-btn" aria-label="انسخ كلمة المرور" onClick={() => copy(c.password)}><Icon name="copy" size={16} /></button>
        <span className="hint">رابط الدخول</span><b style={{ fontSize: 13 }}>{url}</b><button type="button" className="icon-btn" aria-label="انسخ الرابط" onClick={() => copy(url)}><Icon name="copy" size={16} /></button>
      </div>
      <button className="btn btn-soft" onClick={() => copy((c.username ? 'اسم المستخدم: ' + c.username : 'البريد: ' + c.email) + '\nكلمة المرور المؤقتة: ' + c.password + '\nالدخول: ' + url)}><Icon name="copy" size={16} />انسخ الكل كرسالة</button>
      <button className="btn btn-primary" onClick={onClose}>تم</button>
    </Modal>
  );
}
