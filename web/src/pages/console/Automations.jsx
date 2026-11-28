import { useEffect, useState } from 'react';
import { api } from '../../api.js';
import { ErrorBox, Field, Icon, Spinner, Switch, useLoad, useToast } from '../../ui.jsx';
import { ago, n } from '../../fmt.js';

export const AUTO_INFO = {
  welcome: ['ترحيب بالعضو الجديد', 'فور الانضمام، مع رابط البطاقة', 'users'],
  reward_ready: ['مكافأتك جاهزة', 'عندما تكتمل البطاقة', 'gift'],
  thanks: ['شكراً لزيارتك', 'بعد الزيارة، مع طلب التقييم (مرة في الأسبوع)', 'star'],
  birthday: ['عيد ميلاد سعيد', 'صباح يوم ميلاده', 'cake'],
  win_back: ['اشتقنا لك', 'عندما يتأخر عن عادته كثيراً (ذكي)، مرة في الشهر', 'sparkle'],
  expiry: ['تنبيه انتهاء النقاط', 'قبل انتهاء نقاطه بأسبوع', 'alert']
};
const VARS = ['{الاسم}', '{المحل}', '{النقاط}', '{الرابط}', '{المكافأة}'];

export default function Automations() {
  const toast = useToast();
  const d = useLoad(() => api.get('/api/console/automations'), []);
  const box = useLoad(() => api.get('/api/console/outbox'), []);
  const integ = useLoad(() => api.get('/api/console/integrations'), []);
  const [a, setA] = useState(null);
  const [dirty, setDirty] = useState(false);
  useEffect(() => { if (d.data) { setA(d.data.automations); setDirty(false); } }, [d.data]);
  if (d.error) return <ErrorBox text={d.error} />;
  if (!a || !box.data) return <Spinner />;
  const set = (k, patch) => { setA({ ...a, [k]: { ...a[k], ...patch } }); setDirty(true); };
  const save = async () => { try { await api.put('/api/console/automations', a); toast('حُفظت الرسائل التلقائية'); setDirty(false); d.reload(); } catch (x) { toast(x.message, 'err'); } };
  const stat = (k) => d.data.stats.find((s) => s.automation === k) || { n: 0, pending: 0 };
  const waLive = integ.data && integ.data.whatsapp;
  const sendOne = async (m) => { window.open(m.link, '_blank', 'noopener'); await api.post('/api/console/outbox/' + m.id + '/done'); box.reload(); };
  return (
    <>
      <div className="page-head">
        <div><h1>الرسائل التلقائية</h1><p className="muted">واتساب يعمل وحده في اللحظة المناسبة لكل عميل.</p></div>
        <button className="btn btn-primary btn-lg" disabled={!dirty} onClick={save}>{dirty ? 'احفظ' : 'محفوظ'}</button>
      </div>
      {!waLive && <div className="tile tile-butter row" style={{ gap: 12, marginBottom: 14, padding: '14px 18px' }}><Icon name="wa" /><span>واتساب للأعمال غير مربوط بعد، لذلك تُجهَّز الرسائل في «صندوق الإرسال» أدناه لترسلها بضغطة. بعد إضافة المفاتيح في الإعدادات تُرسل تلقائياً.</span></div>}
      <div className="bento">
        <section className="tile span-7" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {Object.entries(AUTO_INFO).map(([k, [title, when, icon]]) => (
            <div key={k} className={'auto-row' + (a[k].on ? ' on' : '')}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="row" style={{ gap: 10 }}><span className="auto-ic"><Icon name={icon} size={18} /></span><span><b>{title}</b><span className="hint" style={{ display: 'block' }}>{when}</span></span></span>
                <span className="row" style={{ gap: 10 }}><span className="hint num">{stat(k).n ? n(stat(k).n) + ' في 30 يوماً' : ''}</span><Switch checked={a[k].on} onChange={(v) => set(k, { on: v })} label={title} /></span>
              </div>
              {a[k].on && <>
                <textarea className="input" rows={2} maxLength={500} value={a[k].text} onChange={(e) => set(k, { text: e.target.value })} style={{ height: 'auto', padding: 12, marginTop: 10 }} aria-label={'نص ' + title} />
                <div className="row" style={{ gap: 6, flexWrap: 'wrap', marginTop: 6 }}>{VARS.map((v) => <button key={v} type="button" className="chip-btn" style={{ padding: '3px 10px', fontSize: 12 }} onClick={() => set(k, { text: a[k].text + ' ' + v })}>{v}</button>)}</div>
                {k === 'win_back' && <div style={{ marginTop: 10, maxWidth: 260 }}><Field label="كوبون خصم مع الرسالة %" id="wbp" hint="0 بدون كوبون. يُضاف للبطاقة لمدة 14 يوماً"><input id="wbp" className="input ltr num" type="number" min="0" max="50" value={a[k].couponPct ?? 0} onChange={(e) => set(k, { couponPct: Number(e.target.value) })} /></Field></div>}
              </>}
            </div>
          ))}
        </section>
        <section className="tile span-5" style={{ alignSelf: 'start' }}>
          <div className="row" style={{ justifyContent: 'space-between', marginBottom: 8 }}><h2>صندوق الإرسال</h2><span className="chip num">{box.data.messages.length}</span></div>
          <p className="hint" style={{ marginBottom: 10 }}>رسائل جاهزة. اضغط «أرسل» ليفتح واتساب بالنص والرقم.</p>
          {box.data.messages.length === 0 && <div className="empty" style={{ padding: 20 }}><img src="/stamps/heart.png" alt="" width="70" /><p className="muted">لا توجد رسائل بانتظار الإرسال.</p></div>}
          <ol className="outbox">
            {box.data.messages.map((m) => (
              <li key={m.id}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="row" style={{ gap: 8 }}><b>{m.name}</b><span className="chip" style={{ fontSize: 11 }}>{(AUTO_INFO[m.automation] || ['حملة'])[0]}</span></div>
                  <p className="hint" style={{ margin: '4px 0 0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.body}</p>
                  <span className="hint num">{ago(m.created_at)}</span>
                </div>
                <button className="btn btn-primary btn-sm" onClick={() => sendOne(m)}><Icon name="wa" size={16} />أرسل</button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </>
  );
}
