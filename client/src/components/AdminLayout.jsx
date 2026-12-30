import React, { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { ShieldCheck, Store, LogOut, Sprout, KeyRound, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [pwOpen, setPwOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    try {
      setPwSaving(true);
      const res = await api.put('/auth/change-password', pwForm);
      if (res.data.success) {
        setPwMsg('Password updated successfully!');
        setPwForm({ currentPassword: '', newPassword: '' });
        setTimeout(() => {
          setPwOpen(false);
          setPwMsg('');
        }, 1200);
      }
    } catch (err) {
      setPwErr(err.response?.data?.message || 'Failed to update password');
    } finally {
      setPwSaving(false);
    }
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
              onClick={() => setPwOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold transition cursor-pointer"
              title="Change Admin Password"
            >
              <KeyRound className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Password</span>
            </button>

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

      {pwOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-sm shadow-xl max-w-sm w-full p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-2.5">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-emerald-600" />
                <span>Change Admin Password</span>
              </h3>
              <button
                type="button"
                onClick={() => setPwOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {pwErr && (
              <div className="p-2 text-xs bg-rose-50 border border-rose-200 text-rose-700 rounded-sm">
                {pwErr}
              </div>
            )}
            {pwMsg && (
              <div className="p-2 text-xs bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-sm">
                {pwMsg}
              </div>
            )}
            <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Current Password</label>
                <input
                  type="password"
                  required
                  value={pwForm.currentPassword}
                  onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-sm"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password (min 6 chars)</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setPwOpen(false)}
                  className="px-3 py-1.5 border border-slate-200 rounded-sm text-slate-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={pwSaving}
                  className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold cursor-pointer"
                >
                  {pwSaving ? 'Updating...' : 'Update Password'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
