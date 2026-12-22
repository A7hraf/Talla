import { Link, Navigate } from 'react-router-dom';
import { useSession } from '../App.jsx';
import { Icon, LangSwitch, Logo, Wordmark } from '../ui.jsx';
import { Strip } from '../components/WalletPass.jsx';
import { ShowcasePass } from './Auth.jsx';
import { TEMPLATES } from '../../../shared/design.js';

const GALLERY = [
  ['black-leather', 'مقهى', 'cup'], ['desert-night', 'حلويات', 'moon'], ['platinum', 'مغسلة سيارات', 'car'], ['sadu', 'مطعم شعبي', 'dallah'],
  ['mashrabiya', 'عطور وبخور', 'incense'], ['oman-sea', 'مأكولات بحرية', 'fish'], ['saddle', 'صالون رجالي', 'scissors'], ['palm-shade', 'تمور', 'dates']
];

export default function Landing() {
  const { me } = useSession();
  if (me && me.user) return <Navigate to={me.user.kind === 'user' ? '/app' : '/staff'} replace />;
  return (
    <div className="lp">
      <section className="lp-hero">
        <header className="lp-nav">
          <Link to="/" className="row" style={{ gap: 10, textDecoration: 'none', color: '#fff' }} aria-label="طلّة"><Logo size={38} /><Wordmark size={26} color="#fff" /></Link>
          <nav className="row" aria-label="روابط" style={{ gap: 4 }}>
            <a href="#designs" className="lp-link hide-sm">التصاميم</a>
            <a href="#how" className="lp-link hide-sm">كيف تعمل</a>
            <Link to="/staff" className="lp-link">الكاشير</Link>
            <Link to="/login" className="lp-link">دخول</Link>
            <LangSwitch dark className="lp-lang" />
            <Link to="/join-request" className="btn btn-sm lp-cta">اطلب الانضمام</Link>
          </nav>
        </header>
        <div className="lp-hero-body">
          <div className="lp-hero-text">
            <h1>بطاقة ولاء<br />تليق بمحلك</h1>
            <p>بطاقة أختام ونقاط في Apple Wallet وGoogle Wallet، بتصميم معدني وجلدي ونقوش عُمانية. عميلك يضيفها بمسح رمز، والكاشير يختمها من أي جوال.</p>
            <div className="row" style={{ flexWrap: 'wrap', marginTop: 8 }}>
              <Link to="/join-request" className="btn btn-lg lp-cta">اطلب الانضمام</Link>
              <Link to="/j/alwaha" className="btn btn-lg lp-ghost">جرّبها كعميل</Link>
            </div>
          </div>
          <div className="lp-fan" aria-hidden="true">
            <ShowcasePass tpl="desert-night" shop="حلويات نزوى" letter="ح" member="سالم العامري" level="فضي" stamps={4} width={300} className="fan-1" />
            <ShowcasePass tpl="platinum" shop="لمعة للسيارات" letter="ل" member="خالد البلوشي" level="بلاتيني" stamps={9} width={300} className="fan-2" />
            <ShowcasePass tpl="black-leather" shop="مقهى الواحة" letter="و" member="مريم الحارثي" level="ذهبي" stamps={7} width={320} className="fan-3" />
          </div>
        </div>
      </section>

      <section id="designs" className="lp-section">
        <div className="lp-head"><h2>تصاميم تُرى من أول نظرة</h2><p className="muted">أختام معدنية مصقولة، وخلفيات جلد وتيتانيوم ونقوش السدو والمشربية. اختر قالباً وغيّر ألوانه وخطه وشعارك، أو صمّم البطاقة بالسحب والإفلات.</p></div>
        <div className="lp-gallery">
          {GALLERY.map(([id, use]) => {
            const t = TEMPLATES.find((x) => x.id === id);
            if (!t) return null;
            return (
              <figure key={id} className="lp-tpl">
                <Strip style={t.style} card={{ stamps: 6, stampsRequired: 10, rewards: 0 }} radius={12} />
                <figcaption><b>{t.name}</b><span className="hint">{use}</span></figcaption>
              </figure>
            );
          })}
        </div>
      </section>

      <section id="how" className="lp-section">
        <div className="lp-head"><h2>كيف تعمل</h2></div>
        <ol className="lp-steps">
          <li><span className="lp-step-n num">1</span><h3>العميل يمسح رمز الانضمام</h3><p className="muted">على الكاونتر. يكتب اسمه ورقمه، وتصل البطاقة إلى محفظة جواله خلال ثوانٍ، بدون تطبيق.</p></li>
          <li><span className="lp-step-n num">2</span><h3>الكاشير يختم من أي جوال</h3><p className="muted">بحساب خاص لكل موظف. الختم والنقاط والكاش باك تُحسب مع الفاتورة، وكل عملية مسجّلة باسمه.</p></li>
          <li><span className="lp-step-n num">3</span><h3>العميل يعود</h3><p className="muted">تتحدّث البطاقة في المحفظة فوراً، ترتفع فئته، وتصله هدية الميلاد ورسائل «اشتقنا لك» تلقائياً.</p></li>
        </ol>
      </section>

      <section className="lp-section">
        <div className="lp-head"><h2>ما يحصل عليه محلك</h2></div>
        <ul className="lp-features">
          {[
            ['gift', 'أختام ونقاط وكاش باك', '10 أختام بهدية، ونقاط على كل ريال، واستبدال كامل أو جزئي.'],
            ['crown', 'فئات للعملاء الأوفياء', 'فضي وذهبي وبلاتيني، لكل فئة تصميم بطاقة ومزايا خاصة.'],
            ['mega', 'عروض تعمل وحدها', 'نقاط مضاعفة في الساعات الهادئة، وتذكير العملاء المنقطعين عبر واتساب.'],
            ['star', 'تقييم بعد كل زيارة', 'نجوم وتعليقات من البطاقة، وتنبيه فوري عند تقييم منخفض.'],
            ['shield', 'فريق بصلاحيات محددة', 'لكل موظف حساب وكلمة مرور، وتختار ما يراه وما يفعله، مع تنبيه للأختام المشبوهة.'],
            ['sparkle', 'مساعد ذكي بالعربي', 'اسأله عن أرقامك واطلب منه تسجيل زيارة أو إنشاء كوبون، ويطلب تأكيدك قبل التنفيذ.']
          ].map(([ic, t, d]) => <li key={t}><span className="stat-ic"><Icon name={ic} size={19} /></span><div><h3>{t}</h3><p className="muted">{d}</p></div></li>)}
        </ul>
      </section>

      <section className="lp-end">
        <div><h2>محلك جاهز لبطاقته؟</h2><p>أرسل بيانات محلك، ويجهّز فريق طلّة الحساب والبطاقة الأولى معك.</p></div>
        <Link to="/join-request" className="btn btn-lg lp-cta">اطلب الانضمام</Link>
      </section>
      <footer className="row hint" style={{ justifyContent: 'center', gap: 8, padding: '18px 10px 28px' }}><Logo size={20} />طلّة، بطاقات ولاء لمحلات عُمان</footer>
    </div>
  );
}
