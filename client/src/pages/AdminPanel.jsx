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
} from 'lucide-react';
import api from '../api/axios';
import MetricCard from '../components/MetricCard';

export default function AdminPanel() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('orders'); // 'orders' | 'farms' | 'users'
  const [claiming, setClaiming] = useState(false);

  const fetchOverview = async () => {
    try {
      setLoading(true);
      setError('');
      const res = await api.get('/admin/overview');
      if (res.data.success) {
        setData(res.data);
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

  const handleFarmStatus = async (farmId, packageStatus) => {
    try {
      await api.put(`/admin/farms/${farmId}`, { packageStatus });
      fetchOverview();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update farm status');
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
        <h2 className="font-bold text-slate-900 text-sm">Admin Access Required</h2>
        <p className="text-xs text-slate-600">{error}</p>
        <button
          type="button"
          disabled={claiming}
          onClick={handleClaimOwner}
          className="px-4 py-2 rounded-sm bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition cursor-pointer"
        >
          {claiming ? 'Activating...' : 'Claim Business Owner Admin Access'}
        </button>
      </div>
    );
  }

  const { stats, orders = [], farms = [], users = [] } = data || {};

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-900 text-white p-4 rounded-sm border border-slate-800 shadow-xs">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-wider text-emerald-400 font-bold">
            BUSINESS OWNER COMMAND CENTER
          </span>
          <h1 className="text-base font-bold tracking-tight flex items-center gap-2 mt-0.5">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>FarmHishab Admin &amp; Subscription Management</span>
          </h1>
        </div>
        <div className="flex items-center gap-2 text-xs font-mono">
          <span className="px-2.5 py-1 rounded-sm bg-slate-800 border border-slate-700 text-slate-300">
            Animals: {stats?.totalAnimals || 0}
          </span>
          <span className="px-2.5 py-1 rounded-sm bg-slate-800 border border-slate-700 text-slate-300">
            Ledger Tx: {stats?.totalTransactions || 0}
          </span>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricCard
          title="Monthly Revenue (MRR)"
          value={`৳${(stats?.totalMRR || 0).toLocaleString()}`}
          subtitle="From active farm packages"
          icon={DollarSign}
          color="emerald"
        />
        <MetricCard
          title="Active Farm Packages"
          value={`${stats?.activeFarms || 0} / ${stats?.totalFarms || 0}`}
          subtitle="Total subscribed farms"
          icon={Building2}
          color="sky"
        />
        <MetricCard
          title="Pending Package Orders"
          value={stats?.pendingOrders || 0}
          subtitle="Awaiting payment approval"
          icon={Package}
          color={stats?.pendingOrders > 0 ? 'amber' : 'slate'}
        />
        <MetricCard
          title="Registered Farmers"
          value={stats?.totalUsers || 0}
          subtitle="Total platform accounts"
          icon={Users}
          color="slate"
        />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-sm border border-slate-200 w-fit text-xs">
        {[
          { id: 'orders', label: `Package Orders (${orders.length})` },
          { id: 'farms', label: `Farms & Subscriptions (${farms.length})` },
          { id: 'users', label: `Farmers & Users (${users.length})` },
        ].map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            className={`px-3 py-1.5 rounded-sm font-semibold transition cursor-pointer ${
              activeTab === t.id
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Package Orders */}
      {activeTab === 'orders' && (
        <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px] uppercase">
              <tr>
                <th className="py-2.5 px-3">Buyer</th>
                <th className="py-2.5 px-3">Farm &amp; Package</th>
                <th className="py-2.5 px-3">Payment / TxID</th>
                <th className="py-2.5 px-3 text-right">Fee</th>
                <th className="py-2.5 px-3 text-center">Status</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {orders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">
                    No package orders yet. Orders placed from the Home Page will appear here.
                  </td>
                </tr>
              ) : (
                orders.map((ord) => (
                  <tr key={ord._id} className="hover:bg-slate-50/70">
                    <td className="py-2.5 px-3">
                      <p className="font-bold text-slate-900">{ord.buyerName}</p>
                      <p className="text-[11px] text-slate-500">
                        {ord.buyerEmail} • {ord.buyerPhone}
                      </p>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-slate-800">{ord.farmName}</p>
                      <p className="text-[10px] font-mono uppercase text-emerald-700">
                        {ord.farmType} • {ord.packagePlan}
                      </p>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">
                      <span className="uppercase font-semibold">{ord.paymentMethod}</span>
                      {ord.transactionId && (
                        <span className="block text-slate-500">Tx: {ord.transactionId}</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                      ৳{ord.monthlyFee}/mo
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase border ${
                          ord.status === 'approved'
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : ord.status === 'rejected'
                            ? 'bg-rose-50 text-rose-700 border-rose-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                        }`}
                      >
                        {ord.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOrderAction(ord._id, 'approved')}
                          className="p-1 rounded-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                          title="Approve & Activate Farm"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOrderAction(ord._id, 'rejected')}
                          className="p-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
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

      {/* Tab 2: Farms & Subscriptions */}
      {activeTab === 'farms' && (
        <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px] uppercase">
              <tr>
                <th className="py-2.5 px-3">Farm Name</th>
                <th className="py-2.5 px-3">Owner</th>
                <th className="py-2.5 px-3">Type / Package</th>
                <th className="py-2.5 px-3 text-right">Fee</th>
                <th className="py-2.5 px-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {farms.map((farm) => (
                <tr key={farm._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{farm.name}</td>
                  <td className="py-2.5 px-3">
                    <p className="text-slate-800 font-medium">{farm.ownerName}</p>
                    <p className="text-[11px] text-slate-500">{farm.ownerEmail}</p>
                  </td>
                  <td className="py-2.5 px-3 font-mono text-[11px] uppercase text-emerald-700">
                    {farm.farmType} • {farm.packagePlan}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono font-bold">
                    ৳{farm.monthlyFee}/mo
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <select
                      value={farm.packageStatus}
                      onChange={(e) => handleFarmStatus(farm._id, e.target.value)}
                      className="px-2 py-1 text-xs font-mono border border-slate-200 rounded-sm bg-white"
                    >
                      <option value="active">active</option>
                      <option value="trial">trial</option>
                      <option value="expired">expired</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Tab 3: Farmers / Users */}
      {activeTab === 'users' && (
        <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px] uppercase">
              <tr>
                <th className="py-2.5 px-3">Name</th>
                <th className="py-2.5 px-3">Email &amp; Phone</th>
                <th className="py-2.5 px-3">Primary Farm</th>
                <th className="py-2.5 px-3 text-center">Role</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-bold text-slate-900">{u.name}</td>
                  <td className="py-2.5 px-3">
                    <p className="text-slate-800">{u.email}</p>
                    <p className="text-[11px] text-slate-500 font-mono">{u.phone || '—'}</p>
                  </td>
                  <td className="py-2.5 px-3 text-slate-700">{u.farmName}</td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleToggleRole(u)}
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase border cursor-pointer ${
                        u.role === 'admin'
                          ? 'bg-slate-900 text-emerald-400 border-slate-800'
                          : 'bg-slate-100 text-slate-700 border-slate-200'
                      }`}
                    >
                      {u.role || 'farmer'}
                    </button>
                  </td>
                  <td className="py-2.5 px-3 text-center">
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(u)}
                      className="p-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                      title="Delete User"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
