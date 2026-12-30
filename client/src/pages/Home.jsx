import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Sprout,
  CheckCircle2,
  ArrowRight,
  Package,
  ShieldCheck,
  Wallet,
  Scale,
  Activity,
  AlertCircle,
  CreditCard,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import Modal from '../components/Modal';

export default function Home() {
  const { isAuthenticated, user } = useAuth();
  const navigate = useNavigate();

  const [packages, setPackages] = useState([]);
  const [settings, setSettings] = useState({});
  const [loadingPkgs, setLoadingPkgs] = useState(true);

  const [selectedPkg, setSelectedPkg] = useState(null);
  const [isOrderModalOpen, setIsOrderModalOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [orderError, setOrderError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState('');

  const [orderForm, setOrderForm] = useState({
    buyerName: user?.name || '',
    buyerEmail: user?.email || '',
    buyerPhone: user?.phone || '',
    password: '',
    farmName: '',
    orderType: 'purchase',
    paymentMethod: 'bkash',
    senderPhone: '',
    transactionId: '',
  });

  useEffect(() => {
    (async () => {
      try {
        const res = await api.get('/packages');
        if (res.data.success) {
          setPackages(res.data.data || []);
          setSettings(res.data.settings || {});
        }
      } catch (err) {
        console.error('Error loading packages:', err);
      } finally {
        setLoadingPkgs(false);
      }
    })();
  }, []);

  const enabledGateways = ['bkash', 'nagad', 'rocket', 'bank'].filter(
    (g) => settings?.[g]?.enabled
  );

  const handleBuyClick = (pkg) => {
    setSelectedPkg(pkg);
    setOrderError('');
    setOrderSuccess('');
    const defaultGw = enabledGateways[0] || 'bkash';
    setOrderForm({
      buyerName: user?.name || '',
      buyerEmail: user?.email || '',
      buyerPhone: user?.phone || '',
      password: '',
      farmName: '',
      orderType: pkg.isFree || pkg.monthlyFee === 0 ? 'free' : 'purchase',
      paymentMethod: defaultGw,
      senderPhone: user?.phone || '',
      transactionId: '',
    });
    setIsOrderModalOpen(true);
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    setOrderError('');
    setSubmitting(true);
    try {
      const res = await api.post('/admin/orders', {
        ...orderForm,
        packageId: selectedPkg._id,
        farmType: selectedPkg.farmType,
      });

      if (res.data.success) {
        if (res.data.token && !isAuthenticated) {
          localStorage.setItem('farmhishab_token', res.data.token);
          localStorage.setItem('farmhishab_user', JSON.stringify(res.data.user));
        }
        setOrderSuccess(res.data.message);
        setTimeout(() => {
          setIsOrderModalOpen(false);
          window.location.href = `${import.meta.env.BASE_URL || '/'}`;
        }, 1500);
      }
    } catch (err) {
      setOrderError(err.response?.data?.message || 'Failed to place package order');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-sm bg-emerald-600 flex items-center justify-center border border-emerald-500/40">
              <Sprout className="w-4 h-4 text-white" />
            </div>
            <div>
              <span className="font-extrabold text-sm tracking-tight">FarmHishab</span>
              <span className="ml-1.5 text-[10px] font-mono px-1.5 py-0.2 rounded-sm bg-slate-800 text-emerald-400 border border-slate-700">
                ERP
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5 text-xs">
            <a
              href="#packages"
              className="px-3 py-1.5 rounded-sm text-slate-300 hover:text-white font-semibold transition"
            >
              Packages
            </a>
            {isAuthenticated ? (
              <>
                <button
                  onClick={() => navigate(user?.role === 'admin' ? '/admin' : '/dashboard')}
                  className="px-3.5 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition cursor-pointer inline-flex items-center gap-1"
                >
                  <span>{user?.role === 'admin' ? 'Open Admin HQ' : 'Open Dashboard'}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3 py-1.5 rounded-sm border border-slate-700 hover:bg-slate-800 text-slate-200 font-semibold transition"
                >
                  Login
                </Link>
                <a
                  href="#packages"
                  className="px-3.5 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-500 text-white font-semibold transition"
                >
                  Buy Package
                </a>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-slate-900 text-white border-b border-slate-800 py-14 px-4">
        <div className="max-w-5xl mx-auto text-center space-y-5">
          <span className="inline-block px-2.5 py-1 rounded-sm bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 font-mono text-[11px] font-bold uppercase tracking-wider">
            Bangladesh&apos;s Complete Livestock &amp; Poultry Farm ERP
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight leading-tight">
            একটি প্ল্যাটফর্মেই আপনার গরু, ছাগল, মহিষ ও পোল্ট্রি খামারের সম্পূর্ণ হিসাব
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto">
            Choose a dedicated package for your farm type. Multiple farms? Easily manage each farm with its own separate package, Least-Cost LP Ration Formulation, Auto-Age tracking, and Cashbox (bKash/Nagad/Cash) sync.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <a
              href="#packages"
              className="px-5 py-2.5 rounded-sm bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider transition inline-flex items-center gap-2"
            >
              <Package className="w-4 h-4" />
              <span>View Farm Packages</span>
            </a>
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-sm bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-xs uppercase tracking-wider transition"
            >
              Farmer / Admin Login
            </Link>
          </div>
        </div>
      </section>

      {/* Core Highlights */}
      <section className="max-w-6xl mx-auto px-4 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            icon: Activity,
            title: 'Auto-Age & Health',
            desc: 'Animal & poultry age increments daily automatically from entry date, with vaccine & production logs.',
          },
          {
            icon: Scale,
            title: 'Least-Cost LP Ration',
            desc: '100 kg batch formulation with BLRI Bangladesh feed database & automatic LP optimization.',
          },
          {
            icon: Wallet,
            title: 'Cashbox & bKash/Nagad',
            desc: 'Default Cashbox auto-updates with every income & expense, plus custom bKash/Nagad/Bank wallets.',
          },
          {
            icon: ShieldCheck,
            title: 'Per-Farm Packages',
            desc: 'Switch between your Dairy, Poultry, or Goat farms from one dropdown—each with its own package.',
          },
        ].map((f, i) => {
          const Icon = f.icon;
          return (
            <div key={i} className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs space-y-2">
              <div className="w-8 h-8 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center">
                <Icon className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-sm text-slate-900">{f.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{f.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Packages Pricing Grid */}
      <section id="packages" className="max-w-6xl mx-auto px-4 pb-16 space-y-6">
        {settings?.noticeBanner && (
          <div className="p-3 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold text-center">
            {settings.noticeBanner}
          </div>
        )}
        <div className="text-center space-y-1.5">
          <h2 className="text-2xl font-black text-slate-900 tracking-tight">
            Farm Packages (প্রতি খামারের জন্য আলাদা প্যাকেজ)
          </h2>
          <p className="text-xs text-slate-600">
            Select the package matching your animal type. Pay via bKash/Nagad/Bank or start a Free Trial if enabled.
          </p>
        </div>

        {loadingPkgs ? (
          <div className="bg-white rounded-sm border border-slate-200 p-8 text-center text-xs font-mono text-slate-500">
            LOADING PACKAGES...
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {packages.map((pkg) => (
              <div
                key={pkg._id}
                className={`bg-white rounded-sm border p-5 shadow-xs flex flex-col justify-between gap-4 ${
                  pkg.farmType === 'cow' || pkg.farmType === 'poultry'
                    ? 'border-emerald-300 ring-1 ring-emerald-100'
                    : 'border-slate-200'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold uppercase px-2 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {pkg.badge || pkg.farmType}
                    </span>
                    <div className="text-right">
                      <span className="font-mono font-black text-xl text-slate-900">
                        {pkg.isFree || pkg.monthlyFee === 0 ? 'FREE' : `৳${pkg.monthlyFee}`}
                        <span className="text-xs font-normal text-slate-500">
                          /{pkg.durationDays || 30}d
                        </span>
                      </span>
                      {!pkg.isFree && settings?.allowTrial !== false && pkg.trialDays > 0 && (
                        <div className="text-[10px] font-mono text-amber-700 font-bold">
                          {pkg.trialDays}-Day Free Trial
                        </div>
                      )}
                    </div>
                  </div>

                  <div>
                    <h3 className="font-bold text-base text-slate-900">{pkg.name}</h3>
                    <p className="text-xs text-slate-600 mt-0.5">{pkg.description}</p>
                  </div>

                  <ul className="space-y-1.5 pt-2 border-t border-slate-100">
                    {(pkg.features || []).map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-slate-700">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => handleBuyClick(pkg)}
                  className="w-full py-2 px-4 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs uppercase tracking-wider transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>
                    {pkg.isFree || pkg.monthlyFee === 0
                      ? `Activate Free ${pkg.farmType.toUpperCase()} Plan`
                      : `Get ${pkg.farmType.toUpperCase()} Package`}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Purchase Package Modal */}
      <Modal
        isOpen={isOrderModalOpen}
        onClose={() => setIsOrderModalOpen(false)}
        title={selectedPkg ? selectedPkg.name : 'Buy Farm Package'}
        eyebrow={
          selectedPkg
            ? selectedPkg.isFree || selectedPkg.monthlyFee === 0
              ? 'FREE PACKAGE'
              : `৳${selectedPkg.monthlyFee} / ${selectedPkg.durationDays || 30} DAYS`
            : 'PACKAGE CHECKOUT'
        }
        icon={Package}
      >
        {orderError && (
          <div className="mb-3 p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{orderError}</span>
          </div>
        )}
        {orderSuccess && (
          <div className="mb-3 p-2.5 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            <span>{orderSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSubmitOrder} className="space-y-3 text-xs">
          {selectedPkg && !selectedPkg.isFree && selectedPkg.monthlyFee > 0 && settings?.allowTrial !== false && selectedPkg.trialDays > 0 && (
            <div className="grid grid-cols-2 gap-2 p-1 rounded-sm bg-slate-100 border border-slate-200">
              <button
                type="button"
                onClick={() => setOrderForm({ ...orderForm, orderType: 'purchase' })}
                className={`py-1.5 rounded-sm font-semibold transition cursor-pointer ${
                  orderForm.orderType === 'purchase'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                Pay Now (৳{selectedPkg.monthlyFee})
              </button>
              <button
                type="button"
                onClick={() => setOrderForm({ ...orderForm, orderType: 'trial' })}
                className={`py-1.5 rounded-sm font-semibold transition cursor-pointer ${
                  orderForm.orderType === 'trial'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-slate-700'
                }`}
              >
                Start {selectedPkg.trialDays}-Day Free Trial
              </button>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Farm Name *</label>
            <input
              type="text"
              required
              value={orderForm.farmName}
              onChange={(e) => setOrderForm({ ...orderForm, farmName: e.target.value })}
              placeholder="e.g. Mayer Doa Poultry / Green Dairy"
              className="w-full px-3 py-1.5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Your Name *</label>
              <input
                type="text"
                required
                value={orderForm.buyerName}
                onChange={(e) => setOrderForm({ ...orderForm, buyerName: e.target.value })}
                placeholder="Md. Rahim"
                className="w-full px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Phone *</label>
              <input
                type="text"
                required
                value={orderForm.buyerPhone}
                onChange={(e) => setOrderForm({ ...orderForm, buyerPhone: e.target.value })}
                placeholder="017XXXXXXXX"
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Email *</label>
              <input
                type="email"
                required
                value={orderForm.buyerEmail}
                onChange={(e) => setOrderForm({ ...orderForm, buyerEmail: e.target.value })}
                placeholder="farmer@example.com"
                className="w-full px-3 py-1.5"
              />
            </div>
            {!isAuthenticated && (
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Account Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={orderForm.password}
                  onChange={(e) => setOrderForm({ ...orderForm, password: e.target.value })}
                  placeholder="Min 6 characters"
                  className="w-full px-3 py-1.5"
                />
              </div>
            )}
          </div>

          {orderForm.orderType === 'purchase' && selectedPkg && !selectedPkg.isFree && selectedPkg.monthlyFee > 0 && (
            <div className="p-3 rounded-sm bg-slate-50 border border-slate-200 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono font-bold uppercase text-[11px] text-slate-800 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Payment Instructions (Pay ৳{selectedPkg.monthlyFee})</span>
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                {(enabledGateways.length ? enabledGateways : ['bkash', 'nagad']).map((gw) => (
                  <button
                    key={gw}
                    type="button"
                    onClick={() => setOrderForm({ ...orderForm, paymentMethod: gw })}
                    className={`py-1.5 px-2 rounded-sm font-mono font-bold uppercase text-[11px] border cursor-pointer ${
                      orderForm.paymentMethod === gw
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    {gw}
                  </button>
                ))}
              </div>

              {settings?.[orderForm.paymentMethod] && (
                <div className="p-2 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-950 text-[11px] space-y-0.5">
                  {orderForm.paymentMethod === 'bank' ? (
                    <>
                      <div className="font-bold">
                        {settings.bank.bankName} — {settings.bank.accountName}
                      </div>
                      <div className="font-mono">A/C: {settings.bank.accountNumber} ({settings.bank.branch})</div>
                    </>
                  ) : (
                    <>
                      <div className="font-bold uppercase">
                        {orderForm.paymentMethod}:{' '}
                        <span className="font-mono text-emerald-800">
                          {settings[orderForm.paymentMethod]?.number || '01700-000000'}
                        </span>{' '}
                        ({settings[orderForm.paymentMethod]?.accountType})
                      </div>
                      {settings[orderForm.paymentMethod]?.instructions && (
                        <div>{settings[orderForm.paymentMethod].instructions}</div>
                      )}
                    </>
                  )}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Sender Number *</label>
                  <input
                    type="text"
                    required
                    value={orderForm.senderPhone}
                    onChange={(e) => setOrderForm({ ...orderForm, senderPhone: e.target.value })}
                    placeholder="017XXXXXXXX"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Transaction ID (TrxID) *
                  </label>
                  <input
                    type="text"
                    required={settings?.requireTrxId !== false}
                    value={orderForm.transactionId}
                    onChange={(e) => setOrderForm({ ...orderForm, transactionId: e.target.value })}
                    placeholder="e.g. BKS9X821KL"
                    className="w-full px-3 py-1.5 font-mono uppercase"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsOrderModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold border border-emerald-600 transition cursor-pointer"
            >
              {submitting
                ? 'Submitting...'
                : orderForm.orderType === 'trial'
                ? 'Start Free Trial'
                : orderForm.orderType === 'free'
                ? 'Activate Free Plan'
                : 'Submit Payment & Order'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
