import React from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ShieldCheck, Store, LogOut, Sprout } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Dedicated Admin Top Navigation */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-sm bg-emerald-600 flex items-center justify-center border border-emerald-500/40">
              <Sprout className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm tracking-tight">FarmHishab</span>
                <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.2 rounded-sm bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                  ADMIN HQ
                </span>
              </div>
              <p className="text-[10px] font-mono text-slate-400">
                {user?.email || 'admin@gmail.com'}
              </p>
            </div>
          </div>

          <nav className="flex items-center gap-2 text-xs">
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm font-semibold transition ${
                  isActive
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`
              }
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Business Panel</span>
            </NavLink>

            <NavLink
              to="/home"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm text-slate-300 hover:text-white hover:bg-slate-800 font-semibold transition"
            >
              <Store className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Package Store</span>
            </NavLink>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-slate-800 hover:bg-rose-600 text-slate-200 hover:text-white border border-slate-700 font-semibold transition cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6">
        <Outlet />
      </main>
    </div>
  );
}
