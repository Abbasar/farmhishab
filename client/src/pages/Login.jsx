import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sprout, Lock, Mail, ArrowRight, CheckCircle2, AlertCircle, KeyRound } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import Modal from '../components/Modal';

export default function Login() {
  const { login, demoLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [isForgotOpen, setIsForgotOpen] = useState(false);
  const [fpStep, setFpStep] = useState(1);
  const [fpEmail, setFpEmail] = useState('');
  const [fpOtp, setFpOtp] = useState('');
  const [fpNewPassword, setFpNewPassword] = useState('');
  const [fpMsg, setFpMsg] = useState('');
  const [fpError, setFpError] = useState('');
  const [fpLoading, setFpLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const data = await login(email, password);
      navigate(data?.user?.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async () => {
    setError('');
    setLoading(true);
    try {
      const data = await demoLogin();
      navigate(data?.user?.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      const target = `${err.config?.baseURL || ''}${err.config?.url || ''}`;
      setError(
        err.response?.data?.message ||
          `Demo login failed: ${err.message}${target ? ` (${target})` : ''}`
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl shadow-2xl max-w-md w-full overflow-hidden border border-slate-200/80">
        {/* Brand Header Banner */}
        <div className="bg-emerald-600 p-7 text-white text-center">
          <div className="w-14 h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center mx-auto mb-3 shadow-lg">
            <Sprout className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-xl font-black tracking-wider uppercase">FarmHishab</h1>
          <p className="text-xs text-emerald-100 mt-1">
            Veterinary &amp; Livestock Farm Management System
          </p>
        </div>

        <div className="p-7 sm:p-8">
          <div className="mb-5">
            <h2 className="text-base font-bold text-slate-900">Sign In to Workstation</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Enter your credentials to access your farm portal
            </p>
          </div>

          {error && (
            <div className="mb-4 p-3 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 text-rose-500 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-[11px] font-mono font-semibold text-slate-600 uppercase tracking-wider mb-1">
                Email Address
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Mail className="w-4 h-4" />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="owner@greenmeadows.com"
                  className="w-full pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-mono font-semibold text-slate-600 uppercase tracking-wider mb-1">
                Password
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setFpEmail(email || '');
                  setFpStep(1);
                  setFpMsg('');
                  setFpError('');
                  setIsForgotOpen(true);
                }}
                className="text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 hover:underline cursor-pointer"
              >
                Forgot Password?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-sm text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 border border-emerald-600 shadow-xs transition flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {loading ? (
                <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Sign In</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </form>

          <div className="mt-5 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={loading}
              className="w-full py-2 px-3 rounded-sm border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>One-Click Demo Login (Pre-loaded Farm)</span>
            </button>
          </div>

          <div className="mt-5 text-center text-xs text-slate-500">
            Don&apos;t have an account yet?{' '}
            <Link
              to="/register"
              className="font-semibold text-emerald-600 hover:text-emerald-700 hover:underline"
            >
              Register your farm
            </Link>
          </div>
        </div>
      </div>

      {/* Forgot Password OTP Modal */}
      <Modal
        isOpen={isForgotOpen}
        onClose={() => setIsForgotOpen(false)}
        title="Reset Password"
        eyebrow="ACCOUNT RECOVERY"
        icon={KeyRound}
        maxWidth="max-w-md"
      >
        {fpError && (
          <div className="mb-3 p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{fpError}</span>
          </div>
        )}
        {fpMsg && (
          <div className="mb-3 p-2.5 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{fpMsg}</span>
          </div>
        )}

        {fpStep === 1 ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setFpError('');
              setFpMsg('');
              setFpLoading(true);
              try {
                const res = await api.post('/auth/forgot-password', { email: fpEmail });
                if (res.data.success) {
                  setFpMsg(
                    `${res.data.message}${res.data.demoOtp ? ` (OTP: ${res.data.demoOtp})` : ''}`
                  );
                  setFpStep(2);
                }
              } catch (err) {
                setFpError(err.response?.data?.message || 'Failed to send OTP');
              } finally {
                setFpLoading(false);
              }
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Registered Email Address *
              </label>
              <input
                type="email"
                required
                value={fpEmail}
                onChange={(e) => setFpEmail(e.target.value)}
                placeholder="farmer@example.com"
                className="w-full px-3 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsForgotOpen(false)}
                className="px-3 py-1.5 border border-slate-200 rounded-sm text-slate-700 font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={fpLoading}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold cursor-pointer"
              >
                {fpLoading ? 'Sending...' : 'Send Reset OTP'}
              </button>
            </div>
          </form>
        ) : (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setFpError('');
              setFpLoading(true);
              try {
                const res = await api.post('/auth/reset-password', {
                  email: fpEmail,
                  otp: fpOtp,
                  newPassword: fpNewPassword,
                });
                if (res.data.success) {
                  setFpMsg(res.data.message);
                  setTimeout(() => setIsForgotOpen(false), 1200);
                }
              } catch (err) {
                setFpError(err.response?.data?.message || 'Failed to reset password');
              } finally {
                setFpLoading(false);
              }
            }}
            className="space-y-3 text-xs"
          >
            <div>
              <label className="block font-semibold text-slate-700 mb-1">6-Digit OTP *</label>
              <input
                type="text"
                required
                value={fpOtp}
                onChange={(e) => setFpOtp(e.target.value)}
                placeholder="123456"
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">New Password *</label>
              <input
                type="password"
                required
                minLength={6}
                value={fpNewPassword}
                onChange={(e) => setFpNewPassword(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full px-3 py-1.5"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFpStep(1)}
                className="px-3 py-1.5 border border-slate-200 rounded-sm text-slate-700 font-semibold cursor-pointer"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={fpLoading}
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold cursor-pointer"
              >
                {fpLoading ? 'Resetting...' : 'Reset Password'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
