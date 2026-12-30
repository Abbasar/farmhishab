import React, { useState, useEffect } from 'react';
import {
  ShieldCheck,
  Users,
  Building2,
  Package,
  DollarSign,
  CheckCircle2,
  XCircle,
  Trash2,
  AlertCircle,
  Plus,
  Edit2,
  Settings,
  CreditCard,
  Gift,
  Clock,
} from 'lucide-react';
import api from '../api/axios';
import MetricCard from '../components/MetricCard';
import Modal from '../components/Modal';

const EMPTY_PKG = {
  name: '',
  slug: '',
  farmType: 'cow',
  monthlyFee: '499',
  isFree: false,
  trialDays: '7',
  durationDays: '30',
  badge: '',
  description: '',
  featuresText: '',
  isActive: true,
  sortOrder: '0',
};

export default function AdminPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'packages' | 'farms' | 'users' | 'settings'
  const [claiming, setClaiming] = useState(false);

  // Package Modal state
  const [pkgModalOpen, setPkgModalOpen] = useState(false);
  const [editingPkg, setEditingPkg] = useState(null);
  const [pkgForm, setPkgForm] = useState(EMPTY_PKG);
  const [pkgSaving, setPkgSaving] = useState(false);

  // Settings state
  const [settingsForm, setSettingsForm] = useState(null);
  const [settingsSaving, setSettingsSaving] = useState(false);
  const [settingsMsg, setSettingsMsg] = useState('');

  // Farm custom edit modal
  const [farmModalOpen, setFarmModalOpen] = useState(false);
  const [editingFarm, setEditingFarm] = useState(null);
  const [farmForm, setFarmForm] = useState({
    packageStatus: 'active',
    monthlyFee: '499',
    grantDays: '30',
    grantFree: false,
  });

  const fetchOverview = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/admin/overview');
      if (res.data.success) {
        setData(res.data);
        if (res.data.settings) {
          setSettingsForm(res.data.settings);
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load Admin Business Panel');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOverview();
  }, []);

  const handleClaimOwner = async () => {
    try {
      setClaiming(true);
      const res = await api.post('/admin/claim-owner');
      if (res.data.success) {
        localStorage.setItem('farmhishab_user', JSON.stringify(res.data.user));
        window.location.reload();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Could not claim owner access');
    } finally {
      setClaiming(false);
    }
  };

  const handleOrderAction = async (orderId, status) => {
    try {
      await api.put(`/admin/orders/${orderId}`, { status });
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update order');
    }
  };

  const handleQuickFarmAction = async (farmId, payload) => {
    try {
      await api.put(`/admin/farms/${farmId}`, payload);
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update farm status');
    }
  };

  const openFarmModal = (farm) => {
    setEditingFarm(farm);
    setFarmForm({
      packageStatus: farm.packageStatus || 'active',
      monthlyFee: String(farm.monthlyFee ?? 499),
      grantDays: '30',
      grantFree: false,
    });
    setFarmModalOpen(true);
  };

  const handleSaveFarmModal = async (e) => {
    e.preventDefault();
    try {
      await api.put(`/admin/farms/${editingFarm._id}`, {
        packageStatus: farmForm.packageStatus,
        monthlyFee: Number(farmForm.monthlyFee),
        grantDays: Number(farmForm.grantDays) || 0,
        grantFree: farmForm.grantFree,
      });
      setFarmModalOpen(false);
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update farm');
    }
  };

  // Package CRUD
  const openPkgModal = (pkg = null) => {
    if (pkg) {
      setEditingPkg(pkg);
      setPkgForm({
        name: pkg.name,
        slug: pkg.slug,
        farmType: pkg.farmType,
        monthlyFee: String(pkg.monthlyFee ?? 0),
        isFree: Boolean(pkg.isFree),
        trialDays: String(pkg.trialDays ?? 7),
        durationDays: String(pkg.durationDays ?? 30),
        badge: pkg.badge || '',
        description: pkg.description || '',
        featuresText: Array.isArray(pkg.features) ? pkg.features.join('\n') : '',
        isActive: pkg.isActive !== false,
        sortOrder: String(pkg.sortOrder ?? 0),
      });
    } else {
      setEditingPkg(null);
      setPkgForm(EMPTY_PKG);
    }
    setPkgModalOpen(true);
  };

  const handleSavePackage = async (e) => {
    e.preventDefault();
    try {
      setPkgSaving(true);
      const payload = {
        ...pkgForm,
        monthlyFee: pkgForm.isFree ? 0 : Number(pkgForm.monthlyFee) || 0,
        trialDays: Number(pkgForm.trialDays) || 0,
        durationDays: Number(pkgForm.durationDays) || 30,
        sortOrder: Number(pkgForm.sortOrder) || 0,
        features: pkgForm.featuresText
          .split('\n')
          .map((s) => s.trim())
          .filter(Boolean),
      };
      if (editingPkg) {
        await api.put(`/admin/packages/${editingPkg._id}`, payload);
      } else {
        await api.post('/admin/packages', payload);
      }
      setPkgModalOpen(false);
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save package');
    } finally {
      setPkgSaving(false);
    }
  };

  const handleDeletePackage = async (pkg) => {
    if (!window.confirm(`Delete package "${pkg.name}"?`)) return;
    try {
      await api.delete(`/admin/packages/${pkg._id}`);
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete package');
    }
  };

  // Settings Save
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      setSettingsSaving(true);
      setSettingsMsg('');
      const res = await api.put('/admin/settings', settingsForm);
      if (res.data.success) {
        setSettingsMsg('Payment & Business settings saved!');
        fetchOverview();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save settings');
    } finally {
      setSettingsSaving(false);
    }
  };

  const handleToggleRole = async (user) => {
    const nextRole = user.role === 'admin' ? 'farmer' : 'admin';
    if (!window.confirm(`Change ${user.name}'s role to ${nextRole.toUpperCase()}?`)) return;
    try {
      await api.put(`/admin/users/${user._id}`, { role: nextRole });
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update user role');
    }
  };

  const handleDeleteUser = async (user) => {
    if (!window.confirm(`Delete user "${user.name}" (${user.email}) and all their farms?`)) return;
    try {
      await api.delete(`/admin/users/${user._id}`);
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete user');
    }
  };

  if (loading) {
    return (
      <div className="bg-white rounded-sm border border-slate-200 p-8 text-center text-xs font-mono text-slate-500">
        LOADING ADMIN BUSINESS OVERVIEW...
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-sm border border-rose-200 p-6 max-w-lg mx-auto text-center space-y-3">
        <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
        <h2 className="text-sm font-bold text-slate-900">Admin Business Access Required</h2>
        <p className="text-xs text-slate-600">{error}</p>
        <button
          type="button"
          onClick={handleClaimOwner}
          disabled={claiming}
          className="px-4 py-2 rounded-sm bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
        >
          {claiming ? 'Verifying...' : 'Claim Business Owner (Admin) Access'}
        </button>
      </div>
    );
  }

  const { stats, users = [], farms = [], orders = [], packages = [] } = data || {};

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3.5 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>FarmHishab Business &amp; SaaS Admin Panel</span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Manage packages, payment gateways (bKash/Nagad/Bank), free trials, orders &amp; subscriptions
          </p>
        </div>
        <button
          type="button"
          onClick={() => openPkgModal()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Create New Package</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricCard
          title="Monthly Recurring (MRR)"
          value={`৳${(stats?.totalMRR || 0).toLocaleString()}`}
          subtitle={`${stats?.activeFarms || 0} active paid farms`}
          icon={DollarSign}
          color="emerald"
        />
        <MetricCard
          title="Pending Payment Orders"
          value={stats?.pendingOrders || 0}
          subtitle={`${orders.length} total package orders`}
          icon={Package}
          color={stats?.pendingOrders > 0 ? 'amber' : 'sky'}
        />
        <MetricCard
          title="Active Packages"
          value={packages.filter((p) => p.isActive).length}
          subtitle={`${packages.length} total plans configured`}
          icon={CreditCard}
          color="slate"
        />
        <MetricCard
          title="Registered Farmers"
          value={stats?.totalUsers || 0}
          subtitle={`${stats?.totalFarms || 0} farms • ${stats?.totalAnimals || 0} livestock`}
          icon={Users}
          color="emerald"
        />
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-2">
        {[
          { id: 'orders', label: `Payment Orders (${orders.length})` },
          { id: 'packages', label: `Packages CRUD (${packages.length})` },
          { id: 'farms', label: `Farms & Trials (${farms.length})` },
          { id: 'users', label: `Users (${users.length})` },
          { id: 'settings', label: 'Payment & Trial Settings' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? 'bg-slate-900 text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ORDERS TAB */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] uppercase text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Buyer &amp; Farm</th>
                <th className="py-2.5 px-3">Type / Plan</th>
                <th className="py-2.5 px-3">Payment &amp; TrxID</th>
                <th className="py-2.5 px-3 text-right">Fee</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan="7" className="py-8 text-center text-slate-400 font-mono">
                    No package orders yet.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o._id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono text-slate-600 whitespace-nowrap">
                      {new Date(o.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-bold text-slate-900">{o.farmName}</div>
                      <div className="text-[11px] text-slate-500">
                        {o.buyerName} • {o.buyerEmail} {o.buyerPhone ? `(${o.buyerPhone})` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono uppercase px-1.5 py-0.5 rounded-sm bg-slate-100 text-slate-700 text-[10px] font-bold">
                        {o.farmType} • {o.orderType || 'purchase'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      <div className="uppercase font-bold text-slate-700">{o.paymentMethod}</div>
                      <div className="text-slate-600">TrxID: {o.transactionId || '—'}</div>
                      {o.senderPhone && <div className="text-[10px] text-slate-400">From: {o.senderPhone}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                      {o.monthlyFee === 0 ? 'FREE' : `৳${o.monthlyFee}/mo`}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase ${
                          o.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : o.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleOrderAction(o._id, 'approved')}
                          className="p-1.5 rounded-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 cursor-pointer"
                          title="Verify Payment & Activate Farm"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOrderAction(o._id, 'rejected')}
                          className="p-1.5 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 cursor-pointer"
                          title="Reject Order"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* PACKAGES CRUD TAB */}
      {activeTab === 'packages' && (
        <div className="space-y-3">
          <div className="flex items-center justify-between bg-white p-3 rounded-sm border border-slate-200">
            <span className="text-xs text-slate-600">
              Create, edit, set Free/Paid, configure Trial Days &amp; Duration for all store packages.
            </span>
            <button
              type="button"
              onClick={() => openPkgModal()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Package</span>
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {packages.map((pkg) => (
              <div
                key={pkg._id}
                className={`bg-white rounded-sm border p-4 shadow-xs flex flex-col justify-between gap-3 ${
                  pkg.isActive ? 'border-slate-200' : 'border-rose-200 opacity-75'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {pkg.farmType}
                    </span>
                    <div className="flex items-center gap-1">
                      {pkg.isFree && (
                        <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-sm bg-sky-50 text-sky-700 border border-sky-200">
                          FREE
                        </span>
                      )}
                      <span
                        className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-sm ${
                          pkg.isActive
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {pkg.isActive ? 'ACTIVE' : 'HIDDEN'}
                      </span>
                    </div>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{pkg.name}</h3>
                  <div className="flex items-baseline gap-2">
                    <span className="text-lg font-mono font-black text-slate-900">
                      {pkg.isFree ? 'FREE (৳0)' : `৳${pkg.monthlyFee}`}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">
                      / {pkg.durationDays}d • Trial: {pkg.trialDays}d
                    </span>
                  </div>
                  {pkg.description && <p className="text-[11px] text-slate-500">{pkg.description}</p>}
                  <ul className="space-y-1 text-[11px] text-slate-600 pt-1">
                    {(pkg.features || []).slice(0, 4).map((f, i) => (
                      <li key={i} className="flex items-center gap-1.5">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                        <span className="truncate">{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="flex items-center justify-end gap-1.5 pt-2.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => openPkgModal(pkg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 text-xs font-semibold cursor-pointer"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePackage(pkg)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-xs font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* FARMS TAB */}
      {activeTab === 'farms' && (
        <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] uppercase text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Farm Name</th>
                <th className="py-2.5 px-3">Owner</th>
                <th className="py-2.5 px-3">Type</th>
                <th className="py-2.5 px-3 text-right">Fee</th>
                <th className="py-2.5 px-3">Expires</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Quick Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {farms.map((f) => (
                <tr key={f._id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{f.name}</td>
                  <td className="py-2.5 px-3 text-slate-600">
                    {f.ownerName} <span className="text-[11px] text-slate-400">({f.ownerEmail})</span>
                  </td>
                  <td className="py-2.5 px-3 font-mono uppercase">{f.farmType}</td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    {f.monthlyFee === 0 ? 'FREE' : `৳${f.monthlyFee}/mo`}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600">
                    {f.expiresAt ? new Date(f.expiresAt).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase ${
                        f.packageStatus === 'active'
                          ? 'bg-emerald-50 text-emerald-700'
                          : f.packageStatus === 'trial'
                          ? 'bg-amber-50 text-amber-800'
                          : f.packageStatus === 'pending'
                          ? 'bg-sky-50 text-sky-700'
                          : 'bg-rose-50 text-rose-700'
                      }`}
                    >
                      {f.packageStatus}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <div className="inline-flex flex-wrap items-center gap-1 justify-center">
                      <button
                        type="button"
                        onClick={() => handleQuickFarmAction(f._id, { packageStatus: 'active', grantDays: 30 })}
                        className="px-2 py-1 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-semibold cursor-pointer"
                        title="Activate for 30 days"
                      >
                        +30d Active
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickFarmAction(f._id, { packageStatus: 'trial', grantDays: 7 })}
                        className="px-2 py-1 rounded-sm bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-semibold cursor-pointer"
                        title="Give 7-day Trial"
                      >
                        7d Trial
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickFarmAction(f._id, { grantFree: true, grantDays: 365 })}
                        className="px-2 py-1 rounded-sm bg-sky-50 text-sky-700 border border-sky-200 text-[10px] font-semibold cursor-pointer"
                        title="Grant Free 1 Year"
                      >
                        <Gift className="w-3 h-3 inline mr-0.5" />
                        Free
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickFarmAction(f._id, { packageStatus: 'expired' })}
                        className="px-2 py-1 rounded-sm bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-semibold cursor-pointer"
                      >
                        Expire
                      </button>
                      <button
                        type="button"
                        onClick={() => openFarmModal(f)}
                        className="p-1 rounded-sm bg-slate-100 text-slate-700 border border-slate-200 cursor-pointer"
                        title="Custom Edit"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* USERS TAB */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 font-mono text-[10px] uppercase text-slate-600">
              <tr>
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Email</th>
                <th className="py-2.5 px-3">Phone</th>
                <th className="py-2.5 px-3 text-center">Role</th>
                <th className="py-2.5 px-3 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{u.name}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{u.email}</td>
                  <td className="py-2.5 px-3 font-mono text-slate-600">{u.phone || '—'}</td>
                  <td className="py-2.5 px-3 text-center">
                    <span
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase ${
                        u.role === 'admin'
                          ? 'bg-slate-900 text-emerald-400'
                          : 'bg-emerald-50 text-emerald-700'
                      }`}
                    >
                      {u.role}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleToggleRole(u)}
                        className="px-2 py-1 rounded-sm bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-semibold cursor-pointer"
                      >
                        Toggle Role
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u)}
                        className="p-1.5 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 cursor-pointer"
                        title="Delete User"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* PAYMENT & TRIAL SETTINGS TAB */}
      {activeTab === 'settings' && settingsForm && (
        <form onSubmit={handleSaveSettings} className="space-y-4">
          {settingsMsg && (
            <div className="p-3 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{settingsMsg}</span>
            </div>
          )}

          {/* Global Trial & Approval Rules */}
          <div className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs space-y-3">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-800 flex items-center gap-2 border-b border-slate-100 pb-2">
              <Clock className="w-4 h-4 text-emerald-600" />
              <span>Trial, Free Access &amp; Payment Verification Rules</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Default Free Trial (Days)</label>
                <input
                  type="number"
                  min="0"
                  value={settingsForm.defaultTrialDays ?? 7}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, defaultTrialDays: Number(e.target.value) })
                  }
                  className="w-full px-3 py-1.5 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Support WhatsApp</label>
                <input
                  type="text"
                  value={settingsForm.supportWhatsapp || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, supportWhatsapp: e.target.value })}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-1.5 font-mono"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Store Notice Banner (Optional)</label>
                <input
                  type="text"
                  value={settingsForm.noticeBanner || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, noticeBanner: e.target.value })}
                  placeholder="e.g. Eid Offer: 7 days free trial on all packages!"
                  className="w-full px-3 py-1.5"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
              <label className="flex items-center gap-2 p-2.5 rounded-sm bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.allowTrial !== false}
                  onChange={(e) => setSettingsForm({ ...settingsForm, allowTrial: e.target.checked })}
                />
                <span className="font-semibold text-slate-800">Allow Free Trial on Signup</span>
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-sm bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.requireTrxId !== false}
                  onChange={(e) => setSettingsForm({ ...settingsForm, requireTrxId: e.target.checked })}
                />
                <span className="font-semibold text-slate-800">Require TrxID for Paid Plans</span>
              </label>
              <label className="flex items-center gap-2 p-2.5 rounded-sm bg-slate-50 border border-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.autoApproveFree !== false}
                  onChange={(e) => setSettingsForm({ ...settingsForm, autoApproveFree: e.target.checked })}
                />
                <span className="font-semibold text-slate-800">Auto-Activate Free Plans</span>
              </label>
            </div>
          </div>

          {/* Payment Gateways */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {['bkash', 'nagad', 'rocket'].map((gw) => {
              const g = settingsForm[gw] || {};
              return (
                <div key={gw} className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs space-y-2.5 text-xs">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <span className="font-mono font-bold uppercase text-slate-900">{gw} Gateway</span>
                    <label className="flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(g.enabled)}
                        onChange={(e) =>
                          setSettingsForm({
                            ...settingsForm,
                            [gw]: { ...g, enabled: e.target.checked },
                          })
                        }
                      />
                      <span className="font-semibold text-emerald-700">Enabled</span>
                    </label>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-slate-600 mb-1">Account Number</label>
                      <input
                        type="text"
                        value={g.number || ''}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, [gw]: { ...g, number: e.target.value } })
                        }
                        placeholder="017XXXXXXXX"
                        className="w-full px-2.5 py-1.5 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-slate-600 mb-1">Account Type</label>
                      <input
                        type="text"
                        value={g.accountType || ''}
                        onChange={(e) =>
                          setSettingsForm({ ...settingsForm, [gw]: { ...g, accountType: e.target.value } })
                        }
                        placeholder="Personal / Merchant"
                        className="w-full px-2.5 py-1.5"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Checkout Instructions</label>
                    <input
                      type="text"
                      value={g.instructions || ''}
                      onChange={(e) =>
                        setSettingsForm({ ...settingsForm, [gw]: { ...g, instructions: e.target.value } })
                      }
                      className="w-full px-2.5 py-1.5"
                    />
                  </div>
                </div>
              );
            })}

            {/* Bank Transfer */}
            <div className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs space-y-2.5 text-xs">
              <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                <span className="font-mono font-bold uppercase text-slate-900">Bank Transfer</span>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(settingsForm.bank?.enabled)}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        bank: { ...(settingsForm.bank || {}), enabled: e.target.checked },
                      })
                    }
                  />
                  <span className="font-semibold text-emerald-700">Enabled</span>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  placeholder="Bank Name"
                  value={settingsForm.bank?.bankName || ''}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      bank: { ...(settingsForm.bank || {}), bankName: e.target.value },
                    })
                  }
                  className="px-2.5 py-1.5"
                />
                <input
                  type="text"
                  placeholder="Account Name"
                  value={settingsForm.bank?.accountName || ''}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      bank: { ...(settingsForm.bank || {}), accountName: e.target.value },
                    })
                  }
                  className="px-2.5 py-1.5"
                />
                <input
                  type="text"
                  placeholder="Account Number"
                  value={settingsForm.bank?.accountNumber || ''}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      bank: { ...(settingsForm.bank || {}), accountNumber: e.target.value },
                    })
                  }
                  className="px-2.5 py-1.5 font-mono"
                />
                <input
                  type="text"
                  placeholder="Branch"
                  value={settingsForm.bank?.branch || ''}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      bank: { ...(settingsForm.bank || {}), branch: e.target.value },
                    })
                  }
                  className="px-2.5 py-1.5"
                />
              </div>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={settingsSaving}
              className="px-5 py-2 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
            >
              {settingsSaving ? 'Saving Settings...' : 'Save All Payment & Trial Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Package Create / Edit Modal */}
      <Modal
        isOpen={pkgModalOpen}
        onClose={() => setPkgModalOpen(false)}
        title={editingPkg ? `Edit ${editingPkg.name}` : 'Create New Package'}
        eyebrow="PACKAGE BUILDER"
        icon={Package}
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleSavePackage} className="space-y-3 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Package Name *</label>
              <input
                type="text"
                required
                value={pkgForm.name}
                onChange={(e) => setPkgForm({ ...pkgForm, name: e.target.value })}
                placeholder="e.g. Poultry Pro"
                className="w-full px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Animal / Farm Type *</label>
              <select
                value={pkgForm.farmType}
                onChange={(e) => setPkgForm({ ...pkgForm, farmType: e.target.value })}
                className="w-full px-3 py-1.5"
              >
                <option value="cow">Cow / Dairy</option>
                <option value="poultry">Poultry</option>
                <option value="goat">Goat</option>
                <option value="sheep">Sheep</option>
                <option value="buffalo">Buffalo</option>
                <option value="mixed">Mixed (All Species)</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Monthly Fee (৳)</label>
              <input
                type="number"
                min="0"
                disabled={pkgForm.isFree}
                value={pkgForm.isFree ? 0 : pkgForm.monthlyFee}
                onChange={(e) => setPkgForm({ ...pkgForm, monthlyFee: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Trial Days</label>
              <input
                type="number"
                min="0"
                value={pkgForm.trialDays}
                onChange={(e) => setPkgForm({ ...pkgForm, trialDays: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Validity (Days)</label>
              <input
                type="number"
                min="1"
                value={pkgForm.durationDays}
                onChange={(e) => setPkgForm({ ...pkgForm, durationDays: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center gap-2 p-2 rounded-sm bg-sky-50 border border-sky-200 cursor-pointer">
              <input
                type="checkbox"
                checked={pkgForm.isFree}
                onChange={(e) => setPkgForm({ ...pkgForm, isFree: e.target.checked })}
              />
              <span className="font-semibold text-sky-900">Make this Package FREE (৳0)</span>
            </label>
            <label className="flex items-center gap-2 p-2 rounded-sm bg-emerald-50 border border-emerald-200 cursor-pointer">
              <input
                type="checkbox"
                checked={pkgForm.isActive}
                onChange={(e) => setPkgForm({ ...pkgForm, isActive: e.target.checked })}
              />
              <span className="font-semibold text-emerald-900">Visible in Package Store</span>
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Badge Text</label>
              <input
                type="text"
                value={pkgForm.badge}
                onChange={(e) => setPkgForm({ ...pkgForm, badge: e.target.value })}
                placeholder="e.g. MOST POPULAR"
                className="w-full px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Sort Order</label>
              <input
                type="number"
                value={pkgForm.sortOrder}
                onChange={(e) => setPkgForm({ ...pkgForm, sortOrder: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description</label>
            <input
              type="text"
              value={pkgForm.description}
              onChange={(e) => setPkgForm({ ...pkgForm, description: e.target.value })}
              className="w-full px-3 py-1.5"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Features (one per line)</label>
            <textarea
              rows="4"
              value={pkgForm.featuresText}
              onChange={(e) => setPkgForm({ ...pkgForm, featuresText: e.target.value })}
              placeholder="Auto-incrementing Daily Age&#10;NRC Ration Formulation"
              className="w-full px-3 py-1.5 font-sans"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setPkgModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={pkgSaving}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold cursor-pointer"
            >
              {pkgSaving ? 'Saving...' : editingPkg ? 'Update Package' : 'Create Package'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Farm Subscription Custom Modal */}
      <Modal
        isOpen={farmModalOpen}
        onClose={() => setFarmModalOpen(false)}
        title={editingFarm ? `Manage ${editingFarm.name}` : 'Manage Farm'}
        eyebrow="SUBSCRIPTION OVERRIDE"
        icon={Building2}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSaveFarmModal} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Subscription Status</label>
            <select
              value={farmForm.packageStatus}
              onChange={(e) => setFarmForm({ ...farmForm, packageStatus: e.target.value })}
              className="w-full px-3 py-1.5"
            >
              <option value="active">Active</option>
              <option value="trial">Trial</option>
              <option value="pending">Pending Payment</option>
              <option value="expired">Expired</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Monthly Fee (৳)</label>
              <input
                type="number"
                min="0"
                value={farmForm.monthlyFee}
                onChange={(e) => setFarmForm({ ...farmForm, monthlyFee: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Extend / Grant Days</label>
              <input
                type="number"
                min="0"
                value={farmForm.grantDays}
                onChange={(e) => setFarmForm({ ...farmForm, grantDays: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
          </div>
          <label className="flex items-center gap-2 p-2.5 rounded-sm bg-sky-50 border border-sky-200 cursor-pointer">
            <input
              type="checkbox"
              checked={farmForm.grantFree}
              onChange={(e) => setFarmForm({ ...farmForm, grantFree: e.target.checked })}
            />
            <span className="font-semibold text-sky-900">Grant FREE Access (৳0)</span>
          </label>
          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setFarmModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
