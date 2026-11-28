import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useSession } from '../App.jsx';
import { Icon, Logo, Wordmark } from '../ui.jsx';
import WalletPass, { stripSrc } from '../components/WalletPass.jsx';
import { THEMES } from '../themes.js';

const DEMO_SHOPS = {
  house: ['بيت القهوة', 'ب', '#FF6B5B'], cups: ['كرك الحارة', 'ك', '#0E7C7B'], burger: ['برجر الشاطئ', 'ب', '#FF6B5B'],
  juice: ['عصائر الريّان', 'ع', '#3E9B5A'], cake: ['حلويات نزوى', 'ح', '#E0533F'], perfume: ['عطور اللبان', 'ع', '#B9822A'],
  garden: ['صالون الورد', 'ص', '#E45D7E'], gym: ['نادي القمّة', 'ن', '#2E6FB8'], car: ['لمعة لغسيل السيارات', 'ل', '#2E6FB8']
};

/** The hero card plays a theme's story, then moves to the next one. */
function LiveCard() {
  const [t, setT] = useState(0);
  const [step, setStep] = useState(3);
  useEffect(() => {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const id = setInterval(() => {
      setStep((s) => {
        if (s >= 10) { setT((x) => (x + 1) % THEMES.length); return 2; }
        return s + 1;
      });
    }, 700);
    return () => clearInterval(id);
  }, []);
  const theme = THEMES[t];
  const [name, letter, color] = DEMO_SHOPS[theme.id];
  const card = { name: 'مريم الحارثي', code: 'M7Q2KD', stamps: step >= 10 ? 0 : step, stampsRequired: 10, rewards: step >= 10 ? 1 : 0, stripIndex: step, points: 180 + step * 35, tierName: step > 7 ? 'بريميوم' : 'عادي' };
  return (
    <div className="hero-card">
      <WalletPass merchant={{ name, logoLetter: letter, logoColor: color }} theme={theme.id} color="teal" card={card} width={330} />
      <div className="hero-caption" aria-live="polite"><b>{theme.name}</b> · {theme.for}</div>
    </div>
  );
}

export default function Landing() {
  const { me } = useSession();
  if (me && me.user) return <Navigate to={me.user.kind === 'user' ? '/app' : '/staff'} replace />;
  return (
    <div className="landing">
      <header className="row" style={{ justifyContent: 'space-between', padding: '6px 4px' }}>
        <div className="row" style={{ gap: 10 }}><Logo size={44} /><Wordmark size={32} /></div>
        <nav className="row" aria-label="روابط">
          <a href="#stories" className="btn btn-ghost btn-sm hide-sm">البطاقات</a>
          <a href="#how" className="btn btn-ghost btn-sm hide-sm">كيف تعمل</a>
          <Link to="/staff" className="btn btn-ghost btn-sm">الكاشير</Link>
          <Link to="/login" className="btn btn-soft btn-sm">تسجيل الدخول</Link>
        </nav>
      </header>

      <section className="tile tile-mint hero">
        <div className="hero-text">
          <span className="chip chip-sun" style={{ alignSelf: 'flex-start' }}><Icon name="sparkle" size={14} />صُنع لمحلات عُمان</span>
          <h1>كل زيارة <span className="hl">طلّة</span></h1>
          <p>بطاقة ولاء في جوال عميلك تحكي قصة. كل زيارة تقدّمها خطوة، وآخر خطوة هدية. أختام ونقاط وفئات وعروض، بدون تطبيق وبدون بطاقات ورق.</p>
          <div className="row" style={{ flexWrap: 'wrap', marginTop: 8 }}>
            <Link to="/signup" className="btn btn-primary btn-lg">ابدأ مجاناً</Link>
            <Link to="/j/alwaha" className="btn btn-soft btn-lg">جرّب كعميل</Link>
          </div>
          <div className="row hint" style={{ gap: 18, marginTop: 10, flexWrap: 'wrap' }}>
            <span className="row" style={{ gap: 6 }}><Icon name="check" size={16} />جاهز في 5 دقائق</span>
            <span className="row" style={{ gap: 6 }}><Icon name="check" size={16} />Apple وGoogle Wallet</span>
            <span className="row" style={{ gap: 6 }}><Icon name="check" size={16} />عربي بالكامل</span>
          </div>
        </div>
        <LiveCard />
      </section>

      <section id="stories" className="section">
        <div className="section-head"><h2>9 قصص لبطاقتك</h2><p className="muted">اختر القصة التي تشبه محلك. كل صورة رُسمت بالأبعاد الثلاثية، و10 خطوات حتى الهدية.</p></div>
        <div className="story-grid">
          {THEMES.map((t) => (
            <figure key={t.id} className="story">
              <div className="story-pics">
                <img src={stripSrc(t.id, 'teal', 3)} alt="" loading="lazy" />
                <img src={stripSrc(t.id, 'teal', 10)} alt={t.name + ': المكافأة'} loading="lazy" className="reward" />
              </div>
              <figcaption><b>{t.name}</b><span className="hint">{t.for}</span><span className="muted" style={{ fontSize: 14 }}>{t.story}</span></figcaption>
            </figure>
          ))}
        </div>
      </section>

      <section id="how" className="section">
        <div className="section-head"><h2>كيف تعمل</h2></div>
        <div className="bento">
          <Step n="1" tint="tile-butter" title="اطبع رمز الانضمام" text="ضعه على الكاونتر. العميل يمسحه، يكتب اسمه ورقمه، ويحصل على بطاقته فوراً." />
          <Step n="2" tint="tile-blush" title="الكاشير يمسح البطاقة" text="من أي جوال. ختم ونقاط على الفاتورة، وكاش باك وعروض الوقت تُحسب وحدها." />
          <Step n="3" tint="" title="العميل يعود" text="القصة تتقدّم، الفئة ترتفع، وهدية عيد ميلاده ودعوة أصدقائه تعمل تلقائياً." />
        </div>
      </section>

      <section className="section">
        <div className="section-head"><h2>كل ما يحتاجه محلك</h2></div>
        <div className="bento">
          <Feature tint="tile-butter" img="gift" title="أختام ونقاط وكاش باك" text="10 أختام = هدية، و1 ريال = 10 نقاط، واستبدال كامل أو جزئي." />
          <Feature tint="tile-blush" img="megaphone" title="عروض تعمل وحدها" text="نقاط مضاعفة في الساعات الهادئة، ورسائل «اشتقنا لك» عبر واتساب." />
          <Feature tint="tile-mint" img="members" title="ادعُ صديقاً" text="كل عميل يدعو أصدقاءه برابط، والهدية بعد أول زيارة حقيقية." />
          <Feature tint="" img="chart" title="تقييم بعد كل زيارة" text="نجوم وتعليقات من البطاقة مباشرة، وتنبيه فوري عند تقييم منخفض." />
          <Feature tint="" img="store" title="فروع وفريق" text="كل كاشير برقم دخول، وتنبيه عند الأختام المشبوهة، وتنبيه قرب الفرع." />
          <Feature tint="tile-butter" img="cards" title="مساعد ذكي" text="يقرأ أرقامك ويقترح العرض المناسب، ويجيب عن أسئلتك بالعربي." />
        </div>
      </section>

      <section className="tile tile-mint cta">
        <h2>جاهز لأول طلّة؟</h2>
        <p className="muted" style={{ color: 'var(--ink-2)' }}>سجّل محلك، اختر قصة البطاقة، واطبع رمز الانضمام اليوم.</p>
        <Link to="/signup" className="btn btn-primary btn-lg">ابدأ مجاناً</Link>
      </section>
      <footer className="row hint" style={{ justifyContent: 'center', gap: 8, padding: 10 }}><Logo size={22} />طلّة · بطاقات ولاء لمحلات عُمان</footer>
    </div>
  );
}

function Step({ n, tint, title, text }) {
  return (
    <div className={'tile span-4 ' + tint} style={{ minHeight: 190 }}>
      <span className="step-n display num">{n}</span>
      <h3 style={{ marginTop: 12 }}>{title}</h3>
      <p style={{ marginTop: 6, color: 'var(--ink-2)' }}>{text}</p>
    </div>
  );
}

function Feature({ tint, img, title, text }) {
  return (
    <div className={'tile span-4 ' + tint} style={{ minHeight: 220 }}>
      <h3 style={{ maxWidth: 220 }}>{title}</h3>
      <p style={{ marginTop: 8, maxWidth: 220, color: 'var(--ink-2)' }}>{text}</p>
      <img className="tile-3d" src={'/img/' + img + '.png'} alt="" style={{ left: 16, bottom: 12, width: 112 }} />
    </div>
  );
}
