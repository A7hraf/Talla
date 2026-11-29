import { useState } from 'react';
import { Field, Icon } from '../../../ui.jsx';
import { FIELD_DEFS, FRONT_FIELDS, BACK_FIELDS, HEADER_FIELDS } from '../../../../../shared/design.js';

const HELP = {
  name: 'اسم العميل', level: 'اسم مستواه', levelNo: 'مثل: المستوى 2 من 4', nextLevel: 'كم باقي للمستوى التالي', points: 'رصيد النقاط',
  pointsValue: 'قيمة النقاط بالريال', stamps: 'الأختام الحالية', reward: 'متى المكافأة', cashback: 'رصيد الكاش باك', visits: 'عدد زياراته',
  cards: 'كم بطاقة أكمل', memberSince: 'تاريخ الانضمام', perk: 'ميزة مستواه', code: 'رقم البطاقة', branches: 'عناوين الفروع', link: 'رابط بطاقته'
};
const HEADER_NAMES = { stamps: 'الأختام', points: 'النقاط', level: 'المستوى', reward: 'المكافأة', none: 'بدون' };
const INFO_FIELDS = [['about', 'عن المحل', 'textarea', 'قهوة مختصة محمّصة في مسقط منذ 2019'], ['hours', 'ساعات العمل', 'textarea', 'السبت–الخميس 7ص–11م، الجمعة 4م–12ص'], ['phone', 'الهاتف', 'ltr', '+968 9123 4567'], ['whatsapp', 'واتساب', 'ltr', '+968 9123 4567'], ['website', 'الموقع', 'ltr', 'alwaha.om'], ['instagram', 'إنستغرام', 'ltr', '@alwaha.cafe'], ['terms', 'الشروط', 'textarea', 'المكافأة لا تُستبدل نقداً. صالحة في جميع الفروع.']];

function FieldList({ title, hint, list, onChange, catalog, custom, max }) {
  const name = (id) => (custom.find((c) => c.id === id) || {}).label || (FIELD_DEFS[id] || {}).label || id;
  const avail = [...catalog.filter((f) => !list.includes(f)), ...custom.map((c) => c.id).filter((id) => !list.includes(id))];
  const move = (i, d) => { const a = [...list]; const j = i + d; if (j < 0 || j >= a.length) return; [a[i], a[j]] = [a[j], a[i]]; onChange(a); };
  return (
    <div className="field-list">
      <div className="row" style={{ justifyContent: 'space-between' }}><h3>{title}</h3><span className="hint num">{list.length}{max ? ' / ' + max : ''}</span></div>
      {hint && <p className="hint" style={{ margin: '2px 0 8px' }}>{hint}</p>}
      <ol>
        {list.map((id, i) => (
          <li key={id}>
            <span className="grip" aria-hidden="true">⋮⋮</span>
            <span style={{ flex: 1, minWidth: 0 }}><b>{name(id)}</b>{HELP[id] && <span className="hint" style={{ marginInlineStart: 8 }}>{HELP[id]}</span>}{id.startsWith('c_') && <span className="chip" style={{ marginInlineStart: 8, fontSize: 11 }}>خاص</span>}</span>
            <button type="button" className="icon-btn sm" aria-label="لأعلى" disabled={i === 0} onClick={() => move(i, -1)}>↑</button>
            <button type="button" className="icon-btn sm" aria-label="لأسفل" disabled={i === list.length - 1} onClick={() => move(i, 1)}>↓</button>
            <button type="button" className="icon-btn sm" aria-label={'احذف ' + name(id)} onClick={() => onChange(list.filter((x) => x !== id))}><Icon name="x" size={14} /></button>
          </li>
        ))}
        {list.length === 0 && <li className="hint">لا شيء هنا بعد.</li>}
      </ol>
      {(!max || list.length < max) && avail.length > 0 && (
        <select className="select" style={{ marginTop: 8 }} value="" aria-label={'أضف إلى ' + title} onChange={(e) => e.target.value && onChange([...list, e.target.value])}>
          <option value="">+ أضف حقلاً…</option>
          {avail.map((id) => <option key={id} value={id}>{name(id)}{HELP[id] ? ' — ' + HELP[id] : ''}</option>)}
        </select>
      )}
    </div>
  );
}

export default function FieldsTab({ design, setFields, info, setInfo }) {
  const f = design.fields;
  const [nc, setNc] = useState({ label: '', value: '', where: 'back' });
  const addCustom = (e) => {
    e.preventDefault();
    if (!nc.label.trim() || !nc.value.trim()) return;
    const id = 'c_' + Math.random().toString(36).slice(2, 8);
    const custom = [...f.custom, { id, label: nc.label.trim(), value: nc.value.trim() }];
    setFields({ ...f, custom, [nc.where]: nc.where === 'front' ? [...f.front, id].slice(0, 4) : [...f.back, id] });
    setNc({ label: '', value: '', where: nc.where });
  };
  const removeCustom = (id) => setFields({ ...f, custom: f.custom.filter((c) => c.id !== id), front: f.front.filter((x) => x !== id), back: f.back.filter((x) => x !== id) });
  return (
    <>
      <div>
        <h2>ماذا يظهر على البطاقة؟</h2>
        <p className="muted" style={{ marginTop: 4 }}>أضف ما يهم عميلك واحذف ما لا يهمه. هذه الحقول تظهر في Apple Wallet وGoogle Wallet، وفي البطاقة العادية.</p>
        {design.canvas && design.canvas.on && <p className="hint" style={{ marginTop: 6, background: 'var(--teal-xl)', borderRadius: 12, padding: '8px 12px' }}>التخطيط الحر مفعّل: بطاقة العميل على الرابط تتبع ترتيبك في «التخطيط الحر»، والمحفظة تتبع هذه القوائم لأن Apple وGoogle تفرضان أماكن ثابتة للحقول.</p>}
      </div>
      <Field label="أعلى البطاقة (بجانب الشعار)" id="hdr"><select id="hdr" className="select" value={f.header} onChange={(e) => setFields({ ...f, header: e.target.value })}>{HEADER_FIELDS.map((h) => <option key={h} value={h}>{HEADER_NAMES[h]}</option>)}</select></Field>
      <FieldList title="وجه البطاقة" hint="حتى 4 معلومات تحت الصورة. الأول والثاني أكبر في Apple Wallet." list={f.front} max={4} catalog={FRONT_FIELDS} custom={f.custom} onChange={(front) => setFields({ ...f, front })} />
      <FieldList title="خلف البطاقة" hint="يظهر عند الضغط على (…) في Apple Wallet وفي صفحة البطاقة." list={f.back} catalog={BACK_FIELDS} custom={f.custom} onChange={(back) => setFields({ ...f, back })} />
      <form className="growth-box" onSubmit={addCustom} style={{ gap: 10 }}>
        <b style={{ color: 'var(--ink)' }}>حقل خاص بمحلك</b>
        <span className="hint">مثل: «واي فاي: Alwaha2026» أو «توصيل مجاني فوق 5 ر.ع» أو «اطلب عبر: talabat».</span>
        <div className="grid-3">
          <input className="input" placeholder="العنوان" maxLength={30} value={nc.label} onChange={(e) => setNc({ ...nc, label: e.target.value })} aria-label="عنوان الحقل" />
          <input className="input" placeholder="القيمة" maxLength={200} value={nc.value} onChange={(e) => setNc({ ...nc, value: e.target.value })} aria-label="قيمة الحقل" />
          <select className="select" value={nc.where} onChange={(e) => setNc({ ...nc, where: e.target.value })} aria-label="مكانه"><option value="back">خلف البطاقة</option><option value="front">وجه البطاقة</option></select>
        </div>
        <button className="btn btn-soft btn-sm" style={{ alignSelf: 'flex-start' }} disabled={!nc.label.trim() || !nc.value.trim()}><Icon name="plus" size={16} />أضف الحقل</button>
        {f.custom.length > 0 && <div className="row" style={{ flexWrap: 'wrap', gap: 6 }}>{f.custom.map((c) => <span key={c.id} className="chip">{c.label}: {c.value}<button type="button" className="chip-x" aria-label={'احذف ' + c.label} onClick={() => removeCustom(c.id)}>×</button></span>)}</div>}
      </form>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h2>معلومات المحل</h2>
        <p className="muted">تُستخدم في حقول «عن المحل» و«ساعات العمل» وغيرها. الحقل الفارغ لا يظهر.</p>
        <div className="grid-2">
          {INFO_FIELDS.map(([k, l, kind, ph]) => (
            <Field key={k} label={l} id={'i_' + k}>
              {kind === 'textarea'
                ? <textarea id={'i_' + k} className="input" rows={2} maxLength={k === 'terms' ? 500 : 300} placeholder={ph} value={info[k] || ''} onChange={(e) => setInfo({ ...info, [k]: e.target.value })} style={{ height: 'auto', padding: 12 }} />
                : <input id={'i_' + k} className="input ltr" placeholder={ph} value={info[k] || ''} onChange={(e) => setInfo({ ...info, [k]: e.target.value })} />}
            </Field>
          ))}
        </div>
      </div>
    </>
  );
}
