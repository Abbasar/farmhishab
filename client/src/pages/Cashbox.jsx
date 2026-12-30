import React, { useState, useEffect } from 'react';
import {
  Wallet,
  Plus,
  Edit2,
  Trash2,
  Star,
  AlertCircle,
  Landmark,
  Smartphone,
  Banknote,
} from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import MetricCard from '../components/MetricCard';
import { useFarm } from '../context/FarmContext';

export default function Cashbox() {
  const { activeFarm, farms } = useFarm();
  const [scope, setScope] = useState('farm');
  const [cashboxes, setCashboxes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingBox, setEditingBox] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const initialForm = {
    name: '',
    type: 'mobile_banking',
    accountNumber: '',
    balance: '0',
    isDefault: false,
    notes: '',
  };
  const [formData, setFormData] = useState(initialForm);

  const fetchCashboxes = async () => {
    try {
      setLoading(true);
      const res = await api.get('/cashboxes', { params: { scope } });
      if (res.data.success) {
        setCashboxes(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching cashboxes:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCashboxes();
  }, [scope]);

  const handleOpenAdd = (box = null) => {
    if (box) {
      setEditingBox(box);
      setFormData({
        name: box.name,
        type: box.type || 'cash',
        accountNumber: box.accountNumber || '',
        balance: String(box.balance ?? 0),
        isDefault: Boolean(box.isDefault),
        notes: box.notes || '',
      });
    } else {
      setEditingBox(null);
      setFormData(initialForm);
    }
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingBox) {
        await api.put(`/cashboxes/${editingBox._id}`, formData);
      } else {
        await api.post('/cashboxes', formData);
      }
      setIsModalOpen(false);
      fetchCashboxes();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save cashbox');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSetDefault = async (box) => {
    try {
      await api.put(`/cashboxes/${box._id}`, { isDefault: true });
      fetchCashboxes();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to set default cashbox');
    }
  };

  const handleDelete = async (box) => {
    if (!window.confirm(`Are you sure you want to delete "${box.name}"?`)) return;
    try {
      await api.delete(`/cashboxes/${box._id}`);
      fetchCashboxes();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete cashbox');
    }
  };

  const totalBalance = cashboxes.reduce((sum, b) => sum + (Number(b.balance) || 0), 0);
  const defaultBox = cashboxes.find((b) => b.isDefault) || cashboxes[0];

  const getIcon = (type) => {
    if (type === 'mobile_banking') return Smartphone;
    if (type === 'bank') return Landmark;
    return Banknote;
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Cashbox &amp; Wallets (bKash, Nagad, Bank)</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              {cashboxes.length} ACCOUNTS
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            All farm Income automatically deposits into your Default Cashbox, and Expenses deduct from it.
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Wallet / Cashbox</span>
        </button>
      </div>

      {/* Farm Scope Tabs */}
      {farms.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 bg-white p-1.5 rounded-sm border border-slate-200 shadow-xs no-print">
          <button
            type="button"
            onClick={() => setScope('farm')}
            className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition cursor-pointer ${
              scope === 'farm'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            {activeFarm?.name || 'Active Farm'} ({activeFarm?.farmType?.toUpperCase() || 'FARM'}) Only
          </button>
          <button
            type="button"
            onClick={() => setScope('all')}
            className={`px-3 py-1.5 rounded-sm text-xs font-semibold transition cursor-pointer ${
              scope === 'all'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            All Farms Combined (সকল খামারের মোট ক্যাশবক্স)
          </button>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <MetricCard
          title="Total Liquid Balance"
          value={`৳${totalBalance.toLocaleString()}`}
          subtitle="Across all cashboxes & wallets"
          icon={Wallet}
          color={totalBalance >= 0 ? 'emerald' : 'rose'}
        />
        <MetricCard
          title="Default Active Cashbox"
          value={defaultBox ? defaultBox.name : 'Main Cashbox'}
          subtitle={defaultBox ? `Balance: ৳${Number(defaultBox.balance).toLocaleString()}` : 'Auto-synced'}
          icon={Star}
          color="sky"
        />
        <MetricCard
          title="Connected Accounts"
          value={cashboxes.length}
          subtitle="Cash, bKash, Nagad & Bank"
          icon={Landmark}
          color="slate"
        />
      </div>

      {/* Cashboxes Grid */}
      {loading ? (
        <div className="bg-white rounded-sm border border-slate-200 p-8 text-center text-xs font-mono text-slate-500">
          LOADING CASHBOXES...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {cashboxes.map((box) => {
            const Icon = getIcon(box.type);
            return (
              <div
                key={box._id}
                className={`bg-white rounded-sm border p-4 shadow-xs flex flex-col justify-between gap-3 ${
                  box.isDefault ? 'border-emerald-400 ring-1 ring-emerald-200' : 'border-slate-200'
                }`}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div
                        className={`w-8 h-8 rounded-sm flex items-center justify-center shrink-0 border ${
                          box.isDefault
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-slate-50 text-slate-700 border-slate-200'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="font-bold text-slate-900 text-sm truncate">{box.name}</h3>
                        <p className="text-[10px] font-mono uppercase text-slate-500">
                          {box.type.replace(/_/g, ' ')}
                          {box.accountNumber ? ` • ${box.accountNumber}` : ''}
                        </p>
                        {scope === 'all' && box.farmName && (
                          <span className="inline-block mt-1 text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded-sm bg-sky-50 text-sky-700 border border-sky-200">
                            {box.farmName}
                          </span>
                        )}
                      </div>
                    </div>

                    {box.isDefault && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-mono font-bold shrink-0">
                        <Star className="w-2.5 h-2.5 fill-emerald-600" />
                        DEFAULT
                      </span>
                    )}
                  </div>

                  <div className="pt-2 border-t border-slate-100">
                    <span className="text-[10px] font-mono uppercase text-slate-500 block">
                      Current Balance
                    </span>
                    <span
                      className={`text-2xl font-mono font-black ${
                        box.balance >= 0 ? 'text-slate-900' : 'text-rose-600'
                      }`}
                    >
                      ৳{Number(box.balance).toLocaleString()}
                    </span>
                  </div>

                  {box.notes && <p className="text-[11px] text-slate-500">{box.notes}</p>}
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  {!box.isDefault ? (
                    <button
                      type="button"
                      onClick={() => handleSetDefault(box)}
                      className="px-2.5 py-1 rounded-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[11px] font-semibold transition cursor-pointer"
                    >
                      Set as Default
                    </button>
                  ) : (
                    <span className="text-[11px] font-mono text-emerald-700 font-semibold">
                      Auto-syncs Ledger
                    </span>
                  )}

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenAdd(box)}
                      className="p-1.5 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                      title="Edit Cashbox"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {cashboxes.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDelete(box)}
                        className="p-1.5 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                        title="Delete Cashbox"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Cashbox Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingBox ? 'Edit Cashbox / Wallet' : 'Add New Cashbox / Wallet'}
        eyebrow="CASHBOX ACCOUNT"
        icon={Wallet}
      >
        {formError && (
          <div className="mb-3 p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Account / Wallet Name *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. bKash Personal, Nagad Merchant, Dutch Bangla Bank"
              className="w-full px-3 py-1.5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Account Type *</label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full px-3 py-1.5"
              >
                <option value="cash">Cashbox (নগদ ক্যাশ)</option>
                <option value="mobile_banking">Mobile Banking (bKash / Nagad / Rocket)</option>
                <option value="bank">Bank Account</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                {editingBox ? 'Current Balance (৳)' : 'Opening Balance (৳)'}
              </label>
              <input
                type="number"
                step="0.01"
                value={formData.balance}
                onChange={(e) => setFormData({ ...formData, balance: e.target.value })}
                className="w-full px-3 py-1.5 font-mono font-bold"
              />
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Phone / Account Number (Optional)
            </label>
            <input
              type="text"
              value={formData.accountNumber}
              onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
              placeholder="e.g. 017XXXXXXXX"
              className="w-full px-3 py-1.5 font-mono"
            />
          </div>

          <div>
            <label className="flex items-center gap-2 cursor-pointer font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={formData.isDefault}
                onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                className="rounded-sm"
              />
              <span>Set as Default Cashbox (Income &amp; Expenses auto-use this account)</span>
            </label>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Notes</label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Optional notes..."
              className="w-full px-3 py-1.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold border border-emerald-600 transition cursor-pointer"
            >
              {submitting ? 'Saving...' : editingBox ? 'Update Cashbox' : 'Create Cashbox'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
