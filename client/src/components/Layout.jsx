import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Wheat,
  Scale,
  ReceiptText,
  LogOut,
  Menu,
  X,
  ChevronRight,
  Sprout,
  Activity,
  PanelLeftClose,
  PanelLeftOpen,
  Wallet,
  Package,
  Shield,
  ShieldCheck,
  Store,
  Building2,
  Globe,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFarm } from '../context/FarmContext';
import { useLanguage } from '../context/LanguageContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const { farms, activeFarm, activeFarmId, selectFarm } = useFarm();
  const { lang, toggleLang, t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const isPending = activeFarm && activeFarm.packageStatus === 'pending';
  const isExpired =
    activeFarm &&
    (activeFarm.packageStatus === 'expired' ||
      (activeFarm.expiresAt && new Date(activeFarm.expiresAt) < new Date()));
  const isLocked = isPending || isExpired;
  const isBypassRoute =
    location.pathname.startsWith('/farms') || location.pathname.startsWith('/settings');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navGroups = [
    {
      label: t('operations'),
      items: [
        {
          name: t('farmDashboard'),
          path: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          name:
            activeFarm?.farmType && activeFarm.farmType !== 'mixed'
              ? `${activeFarm.farmType.charAt(0).toUpperCase() + activeFarm.farmType.slice(1)} Registry`
              : t('livestockRegistry'),
          path: '/animals',
          icon: Activity,
        },
      ],
    },
    {
      label: t('feedNutrition'),
      items: [
        {
          name: t('feedInventory'),
          path: '/inventory',
          icon: Wheat,
        },
        {
          name: t('rationFormulation'),
          path: '/ration-planner',
          icon: Scale,
          badge: activeFarm?.farmType === 'poultry' ? 'LP' : 'NRC',
        },
      ],
    },
    {
      label: t('financePackages'),
      items: [
        {
          name: t('cashboxWallets'),
          path: '/cashbox',
          icon: Wallet,
        },
        {
          name: t('expenseLedger'),
          path: '/ledger',
          icon: ReceiptText,
        },
        {
          name: t('farmsPackages'),
          path: '/farms',
          icon: Package,
        },
        {
          name: t('settingsStaff'),
          path: '/settings',
          icon: Shield,
        },
      ],
    },
  ];

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-300 border-r border-slate-800">
      {/* Sidebar Brand Header */}
      <div className="p-3.5 border-b border-slate-800 bg-slate-950/40 flex items-center justify-between gap-2">
        <Link
          to="/home"
          onClick={() => setMobileMenuOpen(false)}
          className="flex items-center gap-2.5 min-w-0 group"
          title="Go to FarmHishab Home & Package Store"
        >
          <div className="w-8 h-8 rounded-sm bg-emerald-600 group-hover:bg-emerald-500 flex items-center justify-center text-white shrink-0 border border-emerald-500/40 transition">
            <Sprout className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-sm tracking-tight text-white group-hover:text-emerald-300 transition">
                FarmHishab
              </span>
              <span className="text-[10px] font-mono font-semibold uppercase px-1.5 py-0.2 rounded-sm bg-slate-800 text-emerald-400 border border-slate-700">
                PRO
              </span>
            </div>
            <p className="text-[11px] text-slate-400 truncate">
              {activeFarm?.name || user?.farmName || 'Dairy & Livestock ERP'}
            </p>
          </div>
        </Link>

        {isMobile ? (
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="p-1.5 rounded-sm text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={() => setDesktopSidebarOpen(false)}
            className="p-1.5 rounded-sm text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            title="Collapse sidebar"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Active Farm / Animal Switcher Dropdown */}
      {farms.length > 0 && (
        <div className="px-3 py-2.5 border-b border-slate-800 bg-slate-950/30 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase text-slate-400">
            <span className="flex items-center gap-1">
              <Building2 className="w-3 h-3 text-emerald-400" />
              <span>{t('activeFarmPanel')}</span>
            </span>
            <span className="text-emerald-400 font-bold">
              {activeFarm?.farmType?.toUpperCase() || 'COW'}
            </span>
          </div>
          <select
            value={activeFarmId}
            onChange={(e) => selectFarm(e.target.value)}
            className="w-full px-2.5 py-1.5 rounded-sm bg-slate-800 border border-slate-700 text-white text-xs font-semibold focus:outline-none focus:border-emerald-500 cursor-pointer"
          >
            {farms.map((f) => (
              <option key={f._id} value={f._id}>
                {f.name} ({f.farmType.toUpperCase()})
              </option>
            ))}
          </select>
        </div>
      )}

      {/* Navigation Groups */}
      <nav className="flex-1 py-3 px-2.5 space-y-4 overflow-y-auto">
        {navGroups.map((group) => (
          <div key={group.label} className="space-y-1">
            <div className="px-2.5 py-1 text-xs font-mono font-bold uppercase tracking-wider text-slate-400">
              {group.label}
            </div>
            {group.items.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  end={item.path === '/'}
                  className={({ isActive }) =>
                    `flex items-center justify-between px-2.5 py-2 rounded-sm text-xs transition cursor-pointer ${
                      isActive
                        ? 'bg-slate-800 text-white font-semibold border-l-2 border-emerald-400 shadow-xs'
                        : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200 border-l-2 border-transparent'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            isActive ? 'text-emerald-400' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate">{item.name}</span>
                      </div>
                      {item.badge ? (
                        <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-sm font-semibold bg-slate-700 text-emerald-300 border border-slate-600">
                          {item.badge}
                        </span>
                      ) : (
                        <ChevronRight
                          className={`w-3.5 h-3.5 shrink-0 transition ${
                            isActive ? 'opacity-100 text-emerald-400' : 'opacity-0'
                          }`}
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/60 text-[11px] text-slate-400 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-sm bg-emerald-900/60 border border-emerald-500/30 text-emerald-400 flex items-center justify-center font-mono font-bold text-xs shrink-0">
              {user?.name ? user.name.charAt(0).toUpperCase() : 'F'}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {user?.name || 'Farm Owner'}
              </p>
              <p className="text-[10px] font-mono text-slate-400 truncate">
                {user?.email || 'owner@farm.com'}
              </p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            title="Logout"
            className="p-1.5 rounded-sm text-slate-400 hover:text-rose-400 hover:bg-slate-800 border border-transparent hover:border-slate-700 transition cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] font-mono text-slate-400">
          <span>v2.0 • MySQL</span>
          <span className="flex items-center gap-1.5 text-emerald-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" />
            LIVE
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip flex bg-slate-100/70 font-sans text-slate-900">
      {/* Desktop Docked Sidebar */}
      {desktopSidebarOpen && (
        <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen no-print">
          <SidebarContent />
        </aside>
      )}

      {/* Collapsed Desktop Handle */}
      {!desktopSidebarOpen && (
        <button
          onClick={() => setDesktopSidebarOpen(true)}
          className="hidden lg:flex fixed left-0 top-1/2 -translate-y-1/2 z-40 flex-col items-center gap-2 py-3 px-1.5 bg-slate-900 text-slate-300 hover:text-white border border-l-0 border-slate-700 rounded-r-md shadow-lg transition cursor-pointer no-print"
          title="Open Sidebar"
        >
          <span className="w-2 h-2 rounded-full bg-emerald-400" />
          <PanelLeftOpen className="w-3.5 h-3.5 text-emerald-400" />
          <span
            className="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-300"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            MENU
          </span>
        </button>
      )}

      {/* Mobile Slide-over Drawer */}
      {mobileMenuOpen && (
        <>
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-40 lg:hidden animate-fade-in"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="fixed inset-y-0 left-0 w-64 z-50 shadow-2xl lg:hidden">
            <SidebarContent isMobile />
          </aside>
        </>
      )}

      {/* Main Column */}
      <div className="flex-1 flex flex-col min-w-0 max-w-full overflow-x-clip">
        {/* Sticky Top Navbar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 shadow-xs no-print w-full">
          <div className="px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3 max-w-7xl mx-auto">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                onClick={() => {
                  if (window.innerWidth >= 1024) {
                    setDesktopSidebarOpen(!desktopSidebarOpen);
                  } else {
                    setMobileMenuOpen(!mobileMenuOpen);
                  }
                }}
                className="w-9 h-9 rounded-sm border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-700 flex items-center justify-center transition cursor-pointer shrink-0"
                aria-label="Toggle navigation"
              >
                <Menu className="w-4 h-4" />
              </button>

              <div className="w-8 h-8 rounded-sm bg-slate-900 flex items-center justify-center text-emerald-400 shrink-0">
                <Sprout className="w-4 h-4" />
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-extrabold text-sm text-slate-900 tracking-tight">
                    FarmHishab
                  </span>
                  <span className="hidden sm:inline-block text-[10px] font-mono font-semibold uppercase px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-700">
                    VETERINARY &amp; LIVESTOCK
                  </span>
                </div>
                <p className="text-[11px] text-slate-500 truncate">
                  {user?.farmName || 'Green Meadows Dairy & Livestock Farm'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleLang}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-mono font-semibold transition cursor-pointer"
                title="Switch Language (English / বাংলা)"
              >
                <Globe className="w-3.5 h-3.5 text-emerald-600" />
                <span>{lang === 'en' ? 'বাংলা' : 'EN'}</span>
              </button>
              <span className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-mono font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                {user?.name || 'Owner'}
              </span>
              <button
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm border border-slate-200 bg-white hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 text-slate-600 text-xs font-semibold transition cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">{t('logout')}</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-x-clip overflow-y-auto p-3 sm:p-6 lg:p-7 max-w-7xl w-full mx-auto">
          {isLocked && !isBypassRoute ? (
            <div className="max-w-lg mx-auto mt-10 bg-white border border-rose-200 rounded-sm shadow-sm p-6 text-center space-y-4">
              <div className="w-12 h-12 rounded-sm bg-rose-50 border border-rose-200 text-rose-600 flex items-center justify-center mx-auto">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-sm bg-rose-100 text-rose-700">
                  {isPending ? 'PAYMENT VERIFICATION PENDING' : 'SUBSCRIPTION EXPIRED'}
                </span>
                <h2 className="text-lg font-extrabold text-slate-900 pt-1">
                  {activeFarm?.name} — {isPending ? 'Pending Approval' : 'Package Expired'}
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {isPending
                    ? lang === 'bn'
                      ? 'আপনার পেমেন্ট তথ্য অ্যাডমিনের যাচাইয়ের জন্য জমা আছে। অ্যাডমিন অনুমোদন করলেই খামার প্যানেল চালু হবে।'
                      : 'Your payment is pending Admin verification. Your farm panel will unlock as soon as Admin approves the payment.'
                    : lang === 'bn'
                    ? 'এই খামারের প্যাকেজের মেয়াদ শেষ হয়ে গেছে। ডাটা অ্যাক্সেস ও পরিচালনা পুনরায় চালু করতে অনুগ্রহ করে প্যাকেজ রিনিউ করুন।'
                    : 'This farm panel subscription has expired. Please renew or upgrade your package to unlock livestock, feed, ration, and ledger operations.'}
                </p>
              </div>
              <div className="pt-2 flex items-center justify-center gap-2">
                <Link
                  to="/farms"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                >
                  <Package className="w-3.5 h-3.5" />
                  <span>{lang === 'bn' ? 'খামার ও প্যাকেজ দেখুন' : 'View Farms & Packages'}</span>
                </Link>
              </div>
            </div>
          ) : (
            <div key={activeFarmId || 'default'}>
              <Outlet />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
