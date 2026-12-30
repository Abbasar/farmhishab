import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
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
  ShieldCheck,
  Store,
  Building2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useFarm } from '../context/FarmContext';

export default function Layout() {
  const { user, logout } = useAuth();
  const { farms, activeFarm, activeFarmId, selectFarm } = useFarm();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navGroups = [
    {
      label: 'Operations',
      items: [
        {
          name: 'Farm Dashboard',
          path: '/dashboard',
          icon: LayoutDashboard,
        },
        {
          name:
            activeFarm?.farmType && activeFarm.farmType !== 'mixed'
              ? `${activeFarm.farmType.charAt(0).toUpperCase() + activeFarm.farmType.slice(1)} Registry`
              : 'Livestock & Poultry',
          path: '/animals',
          icon: Activity,
        },
      ],
    },
    {
      label: 'Feed & Nutrition',
      items: [
        {
          name: 'Feed & Inventory',
          path: '/inventory',
          icon: Wheat,
        },
        {
          name: 'Ration Formulation',
          path: '/ration-planner',
          icon: Scale,
          badge: activeFarm?.farmType === 'poultry' ? 'LP' : 'NRC',
        },
      ],
    },
    {
      label: 'Finance & Packages',
      items: [
        {
          name: 'Cashbox & Wallets',
          path: '/cashbox',
          icon: Wallet,
        },
        {
          name: 'Expense & Ledger',
          path: '/ledger',
          icon: ReceiptText,
        },
        {
          name: 'My Farms & Packages',
          path: '/farms',
          icon: Package,
        },
      ],
    },
    {
      label: 'Store & Business',
      items: [
        {
          name: 'Package Store (Home)',
          path: '/home',
          icon: Store,
        },
        {
          name: 'Admin Business Panel',
          path: '/admin',
          icon: ShieldCheck,
        },
      ],
    },
  ];

  const SidebarContent = ({ isMobile = false }) => (
    <div className="flex flex-col h-full bg-slate-900 text-slate-300 border-r border-slate-800">
      {/* Sidebar Brand Header */}
      <div className="p-3.5 border-b border-slate-800 bg-slate-950/40 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-sm bg-emerald-600 flex items-center justify-center text-white shrink-0 border border-emerald-500/40">
            <Sprout className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-sm tracking-tight text-white">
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
        </div>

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
              <span>Active Farm Panel</span>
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
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-x-clip overflow-y-auto p-3 sm:p-6 lg:p-7 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
