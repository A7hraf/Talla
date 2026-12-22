import { createContext, useContext } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useSession } from '../../App.jsx';
import { api } from '../../api.js';
import { Icon, LangSwitch, Logo, MerchantBadge, useLoad } from '../../ui.jsx';
import Assistant from '../../components/Assistant.jsx';
import CommandPalette from '../../components/CommandPalette.jsx';

// Screens that belong to a feature the platform owner can switch off per shop.
const NAV_FEATURE = { '/app/reports': 'reports', '/app/reviews': 'reviews', '/app/offers': 'coupons', '/app/rewards': 'rewards', '/app/automations': ['automations', 'campaigns'] };
const navOn = (to, ent) => { const f = NAV_FEATURE[to]; if (!f || !ent) return true; return (Array.isArray(f) ? f : [f]).some((k) => ent.features[k]); };

const ConsoleCtx = createContext(null);
export const useConsole = () => useContext(ConsoleCtx);

const NAV = [
  ['/app', 'home', 'الرئيسية', true],
  ['/app/customers', 'users', 'العملاء'],
  ['/app/reports', 'chart', 'التقارير'],
  ['/app/reviews', 'star', 'التقييمات'],
  ['/app/offers', 'mega', 'العروض'],
  ['/app/rewards', 'gift', 'المكافآت'],
  ['/app/automations', 'wa', 'الرسائل'],
  ['/app/card', 'card', 'البطاقة'],
  ['/app/team', 'store', 'الفروع'],
  ['/app/settings', 'gear', 'الإعدادات']
];

export default function ConsoleLayout() {
  const { me, logout } = useSession();
  const nav = useNavigate();
  const base = useLoad(() => api.get('/api/console/merchant'), []);
  const counts = useLoad(() => api.get('/api/console/customers?segment=at_risk&page=1'), []);
  const m = me.merchant;
  const atRisk = counts.data ? counts.data.counts.at_risk : 0;
  const ent = base.data ? base.data.entitlements : null;
  return (
    <ConsoleCtx.Provider value={{ merchant: base.data ? base.data.merchant : null, program: base.data ? base.data.program : null, ent: base.data ? base.data.entitlements : null, usage: base.data ? base.data.usage : null, reloadBase: base.reload }}>
      <div className="shell">
        <nav className="rail" aria-label="القائمة">
          <span className="rail-logo" style={{ marginBottom: 12 }}><Logo size={52} /></span>
          {NAV.filter(([to]) => navOn(to, base.data && base.data.entitlements)).map(([to, icon, label, end]) => (
            <NavLink key={to} to={to} end={end} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon name={icon} size={24} stroke={2} />
              <span>{label}</span>
              {to === '/app/customers' && atRisk > 0 && <span className="badge num" aria-label={atRisk + ' معرّضون للانقطاع'}>{atRisk}</span>}
            </NavLink>
          ))}
          <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
            <button className="icon-btn" title="بحث سريع (Ctrl+K)" aria-label="بحث سريع (Ctrl+K)" onClick={() => window.dispatchEvent(new Event('talla-palette'))}><Icon name="search" size={20} /></button>
            <a href="/staff" title="شاشة الكاشير" aria-label="شاشة الكاشير" style={{ minHeight: 52 }}><Icon name="scan" size={24} /><span>الكاشير</span></a>
            <LangSwitch compact className="rail-lang" />
            <button className="icon-btn" title="تسجيل الخروج" aria-label="تسجيل الخروج" onClick={async () => { await logout(); nav('/login'); }}><Icon name="logout" size={20} /></button>
            <MerchantBadge letter={m.logo_letter} color={m.logo_color} size={46} radius="16px" />
          </div>
        </nav>
        <main className="main" id="main"><Outlet /></main>
        <Assistant />
        <CommandPalette pages={NAV.filter(([to]) => navOn(to, ent))} aiOn={Boolean(ent && ent.ai.enabled)}
          actions={[{ label: 'أضف عميلاً جديداً', icon: 'plus', to: '/app/customers?add=1' }, { label: 'أنشئ عرضاً أو كوبوناً', icon: 'mega', to: '/app/offers' }, { label: 'عدّل تصميم البطاقة', icon: 'card', to: '/app/card' }, { label: 'أضف موظفاً أو عدّل صلاحياته', icon: 'shield', to: '/app/team' }, { label: 'افتح شاشة الكاشير', icon: 'scan', to: '/staff' }]} />
      </div>
    </ConsoleCtx.Provider>
  );
}
