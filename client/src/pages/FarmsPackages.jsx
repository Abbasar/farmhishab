import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Building2,
  Plus,
  Edit2,
  Trash2,
  Package,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Printer,
  CreditCard,
} from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import MetricCard from '../components/MetricCard';
import { useFarm } from '../context/FarmContext';

export default function FarmsPackages() {
  const navigate = useNavigate();
  const { refreshFarms } = useFarm();
  const [farms, setFarms] = useState([]);
  const [packages, setPackages] = useState([]);
  const [settings, setSettings] = useState({});
  const [totalMonthlyBilling, setTotalMonthlyBilling] = useState(0);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFarm, setEditingFarm] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Renew / Pay modal
  const [renewModalOpen, setRenewModalOpen] = useState(false);
  const [renewFarm, setRenewFarm] = useState(null);
  const [renewError, setRenewError] = useState('');
  const [renewForm, setRenewForm] = useState({
    packageId: '',
    paymentMethod: 'bkash',
    senderPhone: '',
    transactionId: '',
  });

  const [formData, setFormData] = useState({
    name: '',
    packageId: '',
    farmType: 'cow',
    location: '',
    orderType: 'purchase',
    paymentMethod: 'bkash',
    senderPhone: '',
    transactionId: '',
  });

  const fetchData = async () => {
    try {
      setLoading(true);
      const [farmsRes, pkgsRes] = await Promise.all([api.get('/farms'), api.get('/packages')]);
      if (farmsRes.data.success) {
        setFarms(farmsRes.data.data);
        setTotalMonthlyBilling(farmsRes.data.totalMonthlyBilling || 0);
      }
      if (pkgsRes.data.success) {
        setPackages(pkgsRes.data.data || []);
        setSettings(pkgsRes.data.settings || {});
      }
    } catch (err) {
      console.error('Error fetching farms/packages:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const enabledGateways = ['bkash', 'nagad', 'rocket', 'bank'].filter(
    (g) => settings?.[g]?.enabled
  );

  const selectedAddPkg =
    packages.find((p) => p._id === formData.packageId) ||
    packages.find((p) => p.farmType === formData.farmType) ||
    packages[0] ||
    null;

  const handleOpenAdd = (farm = null) => {
    const defaultGw = enabledGateways[0] || 'bkash';
    if (farm) {
      setEditingFarm(farm);
      setFormData({
        name: farm.name,
        packageId: '',
        farmType: farm.farmType,
        location: farm.location || '',
        orderType: 'purchase',
        paymentMethod: defaultGw,
        senderPhone: '',
        transactionId: '',
      });
    } else {
      setEditingFarm(null);
      const firstPkg = packages[0];
      setFormData({
        name: '',
        packageId: firstPkg?._id || '',
        farmType: firstPkg?.farmType || 'cow',
        location: '',
        orderType: firstPkg?.isFree || firstPkg?.monthlyFee === 0 ? 'free' : 'purchase',
        paymentMethod: defaultGw,
        senderPhone: '',
        transactionId: '',
      });
    }
    setFormError('');
    setIsModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingFarm) {
        await api.put(`/farms/${editingFarm._id}`, {
          name: formData.name,
          location: formData.location,
        });
      } else {
        await api.post('/farms', {
          ...formData,
          packageId: selectedAddPkg?._id || formData.packageId,
          farmType: selectedAddPkg?.farmType || formData.farmType,
        });
      }
      setIsModalOpen(false);
      await fetchData();
      await refreshFarms();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save farm');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenRenew = (farm) => {
    const matchingPkg =
      packages.find((p) => p.slug === farm.packagePlan) ||
      packages.find((p) => p.farmType === farm.farmType) ||
      packages[0];
    setRenewFarm(farm);
    setRenewError('');
    setRenewForm({
      packageId: matchingPkg?._id || '',
      paymentMethod: enabledGateways[0] || 'bkash',
      senderPhone: '',
      transactionId: '',
    });
    setRenewModalOpen(true);
  };

  const handleSubmitRenew = async (e) => {
    e.preventDefault();
    setRenewError('');
    setSubmitting(true);
    try {
      const res = await api.post(`/farms/${renewFarm._id}/renew`, renewForm);
      if (res.data.success) {
        setRenewModalOpen(false);
        await fetchData();
        await refreshFarms();
      }
    } catch (err) {
      setRenewError(err.response?.data?.message || 'Failed to submit renewal payment');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (farm) => {
    if (!window.confirm(`Delete farm "${farm.name}"?`)) return;
    try {
      await api.delete(`/farms/${farm._id}`);
      await fetchData();
      await refreshFarms();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete farm');
    }
  };

  const renewPkg = packages.find((p) => p._id === renewForm.packageId) || null;

  const renderGatewayBox = (method, fee, senderVal, setSender, trxVal, setTrx, setMethod) => (
    <div className="p-3 rounded-sm bg-slate-50 border border-slate-200 space-y-2.5">
      <div className="font-mono font-bold uppercase text-[11px] text-slate-800 flex items-center gap-1.5">
        <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
        <span>Pay ৳{fee} via Gateway &amp; Enter TrxID</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {(enabledGateways.length ? enabledGateways : ['bkash', 'nagad']).map((gw) => (
          <button
            key={gw}
            type="button"
            onClick={() => setMethod(gw)}
            className={`py-1.5 px-2 rounded-sm font-mono font-bold uppercase text-[11px] border cursor-pointer ${
              method === gw
                ? 'bg-slate-900 text-white border-slate-900'
                : 'bg-white text-slate-700 border-slate-200'
            }`}
          >
            {gw}
          </button>
        ))}
      </div>

      {settings?.[method] && (
        <div className="p-2 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-950 text-[11px] space-y-0.5">
          {method === 'bank' ? (
            <>
              <div className="font-bold">
                {settings.bank.bankName} — {settings.bank.accountName}
              </div>
              <div className="font-mono">
                A/C: {settings.bank.accountNumber} ({settings.bank.branch})
              </div>
            </>
          ) : (
            <>
              <div className="font-bold uppercase">
                {method}:{' '}
                <span className="font-mono text-emerald-800">
                  {settings[method]?.number || '01700-000000'}
                </span>{' '}
                ({settings[method]?.accountType})
              </div>
              {settings[method]?.instructions && <div>{settings[method].instructions}</div>}
            </>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Sender Phone *</label>
          <input
            type="text"
            required
            value={senderVal}
            onChange={(e) => setSender(e.target.value)}
            placeholder="017XXXXXXXX"
            className="w-full px-3 py-1.5 font-mono"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-700 mb-1">Transaction ID (TrxID) *</label>
          <input
            type="text"
            required={settings?.requireTrxId !== false}
            value={trxVal}
            onChange={(e) => setTrx(e.target.value)}
            placeholder="e.g. BKS9X821KL"
            className="w-full px-3 py-1.5 font-mono uppercase"
          />
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>My Farms &amp; Per-Farm Packages</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              {farms.length} FARMS
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Each animal type has its own dedicated panel. Multiple farms require a separate active package per farm.
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add New Farm + Package</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <MetricCard
          title="Total Farms"
          value={farms.length}
          subtitle="Each farm has its own package"
          icon={Building2}
          color="emerald"
        />
        <MetricCard
          title="Active Monthly Billing"
          value={`৳${totalMonthlyBilling.toLocaleString()}/mo`}
          subtitle="Across active paid farms"
          icon={Package}
          color="sky"
        />
        <MetricCard
          title="Available Packages"
          value={`${packages.length} Plans`}
          subtitle="Managed by FarmHishab Admin"
          icon={CheckCircle2}
          color="slate"
        />
      </div>

      {/* Farms & Packages Grid */}
      {loading ? (
        <div className="bg-white rounded-sm border border-slate-200 p-8 text-center text-xs font-mono text-slate-500">
          LOADING FARMS &amp; PACKAGES...
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {farms.map((farm) => {
            const pkg =
              packages.find((p) => p.slug === farm.packagePlan) ||
              packages.find((p) => p.farmType === farm.farmType) || {
                name: `${farm.farmType.toUpperCase()} Package`,
                features: [],
              };
            const panelPath =
              farm.farmType === 'mixed' ? '/animals' : `/panel/${farm.farmType}`;
            const isExpiredDate = farm.expiresAt && new Date(farm.expiresAt) < new Date();
            const needsPay =
              farm.packageStatus === 'expired' ||
              farm.packageStatus === 'pending' ||
              farm.packageStatus === 'trial' ||
              isExpiredDate;

            return (
              <div
                key={farm._id}
                className="bg-white rounded-sm border border-slate-200 p-4 shadow-xs flex flex-col justify-between gap-3"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-mono uppercase px-1.5 py-0.5 rounded-sm bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                        {farm.farmType} FARM
                      </span>
                      <h3 className="font-bold text-slate-900 text-sm mt-1.5">{farm.name}</h3>
                      {farm.location && (
                        <p className="text-[11px] text-slate-500">{farm.location}</p>
                      )}
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase border ${
                        farm.packageStatus === 'active'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : farm.packageStatus === 'trial'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : farm.packageStatus === 'pending'
                          ? 'bg-sky-50 text-sky-700 border-sky-200'
                          : 'bg-rose-50 text-rose-700 border-rose-200'
                      }`}
                    >
                      {farm.packageStatus}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-sm bg-slate-50 border border-slate-200">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-bold text-slate-800">{pkg.name}</span>
                      <span className="font-mono font-black text-emerald-700 text-sm">
                        {farm.monthlyFee === 0 ? 'FREE' : `৳${farm.monthlyFee}/mo`}
                      </span>
                    </div>
                    {farm.expiresAt && (
                      <div className="text-[10px] font-mono text-slate-500 mt-1">
                        Expires: {new Date(farm.expiresAt).toLocaleDateString()}
                      </div>
                    )}
                    <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600">
                      {(pkg.features || []).slice(0, 3).map((f, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => navigate(panelPath)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition cursor-pointer"
                    >
                      <span>Open Panel</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                    {needsPay && (
                      <button
                        type="button"
                        onClick={() => handleOpenRenew(farm)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold transition cursor-pointer"
                      >
                        <CreditCard className="w-3 h-3" />
                        <span>Pay / Renew</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5 no-print">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="p-1.5 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                      title="Print Package Invoice"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleOpenAdd(farm)}
                      className="p-1.5 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                      title="Edit Farm Name/Location"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {farms.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDelete(farm)}
                        className="p-1.5 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                        title="Delete Farm"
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

      {/* Add / Edit Farm Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingFarm ? `Edit ${editingFarm.name}` : 'Create New Farm + Package'}
        eyebrow="PER-FARM PACKAGE"
        icon={Building2}
      >
        {formError && (
          <div className="mb-3 p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Farm Name *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Mayer Doa Poultry Farm"
              className="w-full px-3 py-1.5"
            />
          </div>

          {!editingFarm && (
            <>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Select Package *
                </label>
                <select
                  value={formData.packageId}
                  onChange={(e) => {
                    const p = packages.find((x) => x._id === e.target.value);
                    setFormData({
                      ...formData,
                      packageId: e.target.value,
                      farmType: p?.farmType || 'cow',
                      orderType: p?.isFree || p?.monthlyFee === 0 ? 'free' : 'purchase',
                    });
                  }}
                  className="w-full px-3 py-1.5"
                >
                  {packages.map((p) => (
                    <option key={p._id} value={p._id}>
                      {p.name} ({p.farmType.toUpperCase()}) —{' '}
                      {p.isFree || p.monthlyFee === 0 ? 'FREE' : `৳${p.monthlyFee}/${p.durationDays}d`}
                    </option>
                  ))}
                </select>
              </div>

              {selectedAddPkg &&
                !selectedAddPkg.isFree &&
                selectedAddPkg.monthlyFee > 0 &&
                settings?.allowTrial !== false &&
                selectedAddPkg.trialDays > 0 && (
                  <div className="grid grid-cols-2 gap-2 p-1 rounded-sm bg-slate-100 border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, orderType: 'purchase' })}
                      className={`py-1.5 rounded-sm font-semibold cursor-pointer ${
                        formData.orderType === 'purchase'
                          ? 'bg-emerald-600 text-white'
                          : 'text-slate-700'
                      }`}
                    >
                      Pay Now (৳{selectedAddPkg.monthlyFee})
                    </button>
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, orderType: 'trial' })}
                      className={`py-1.5 rounded-sm font-semibold cursor-pointer ${
                        formData.orderType === 'trial'
                          ? 'bg-amber-600 text-white'
                          : 'text-slate-700'
                      }`}
                    >
                      Start {selectedAddPkg.trialDays}-Day Free Trial
                    </button>
                  </div>
                )}

              {formData.orderType === 'purchase' &&
                selectedAddPkg &&
                !selectedAddPkg.isFree &&
                selectedAddPkg.monthlyFee > 0 &&
                renderGatewayBox(
                  formData.paymentMethod,
                  selectedAddPkg.monthlyFee,
                  formData.senderPhone,
                  (v) => setFormData({ ...formData, senderPhone: v }),
                  formData.transactionId,
                  (v) => setFormData({ ...formData, transactionId: v }),
                  (m) => setFormData({ ...formData, paymentMethod: m })
                )}
            </>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Location</label>
            <input
              type="text"
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder="e.g. Savar, Dhaka"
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
              {submitting
                ? 'Saving...'
                : editingFarm
                ? 'Update Farm'
                : formData.orderType === 'trial'
                ? 'Start Free Trial'
                : 'Submit & Create Farm'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Pay / Renew Modal */}
      <Modal
        isOpen={renewModalOpen}
        onClose={() => setRenewModalOpen(false)}
        title={renewFarm ? `Renew ${renewFarm.name}` : 'Renew Package'}
        eyebrow="PACKAGE PAYMENT & RENEWAL"
        icon={CreditCard}
      >
        {renewError && (
          <div className="mb-3 p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{renewError}</span>
          </div>
        )}
        <form onSubmit={handleSubmitRenew} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Select Plan</label>
            <select
              value={renewForm.packageId}
              onChange={(e) => setRenewForm({ ...renewForm, packageId: e.target.value })}
              className="w-full px-3 py-1.5"
            >
              {packages.map((p) => (
                <option key={p._id} value={p._id}>
                  {p.name} — {p.isFree || p.monthlyFee === 0 ? 'FREE' : `৳${p.monthlyFee}/${p.durationDays}d`}
                </option>
              ))}
            </select>
          </div>

          {renewPkg && !renewPkg.isFree && renewPkg.monthlyFee > 0 &&
            renderGatewayBox(
              renewForm.paymentMethod,
              renewPkg.monthlyFee,
              renewForm.senderPhone,
              (v) => setRenewForm({ ...renewForm, senderPhone: v }),
              renewForm.transactionId,
              (v) => setRenewForm({ ...renewForm, transactionId: v }),
              (m) => setRenewForm({ ...renewForm, paymentMethod: m })
            )}

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setRenewModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 font-semibold cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold cursor-pointer"
            >
              {submitting ? 'Submitting...' : 'Submit Renewal Payment'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
