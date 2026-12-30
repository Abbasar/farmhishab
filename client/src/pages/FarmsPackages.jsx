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
} from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import MetricCard from '../components/MetricCard';
import { useFarm } from '../context/FarmContext';

const PACKAGES = {
  cow: {
    id: 'dairy_pro',
    label: 'Dairy & Cattle Package',
    fee: 499,
    features: ['Individual Cow/Calf Registry', 'Milk Yield & Fat% Tracking', 'NRC Ration & Auto-Age'],
  },
  poultry: {
    id: 'poultry_pro',
    label: 'Poultry Flock & Hatchery Package',
    fee: 499,
    features: ['Batch/Flock Registry & Mortality', 'Daily Egg & FCR Tracking', 'Least-Cost LP Ration'],
  },
  goat: {
    id: 'goat_pro',
    label: 'Goat & Small Ruminant Package',
    fee: 399,
    features: ['Doe/Buck/Kid Tracking', 'Vaccination & Booster Alerts', 'Goat NRC Formulation'],
  },
  sheep: {
    id: 'sheep_pro',
    label: 'Sheep Farm Package',
    fee: 399,
    features: ['Flock & Lamb Tracking', 'Auto-Age & Health Logs', 'Sheep Ration Formulation'],
  },
  buffalo: {
    id: 'buffalo_pro',
    label: 'Buffalo Dairy Package',
    fee: 499,
    features: ['Buffalo Registry & Milk Logs', 'Vaccination Timeline', 'High-Fat Milk Rationing'],
  },
  mixed: {
    id: 'mixed_pro',
    label: 'Multi-Species Bundle Package',
    fee: 899,
    features: ['All Animal Panels Included', 'Unified Cashbox & Ledger', 'Priority Support'],
  },
};

export default function FarmsPackages() {
  const navigate = useNavigate();
  const { selectFarm, refreshFarms } = useFarm();
  const [farms, setFarms] = useState([]);
  const [totalMonthlyBilling, setTotalMonthlyBilling] = useState(0);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingFarm, setEditingFarm] = useState(null);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    name: '',
    farmType: 'poultry',
    location: '',
    packageStatus: 'active',
  });

  const fetchFarms = async () => {
    try {
      setLoading(true);
      const res = await api.get('/farms');
      if (res.data.success) {
        setFarms(res.data.data);
        setTotalMonthlyBilling(res.data.totalMonthlyBilling || 0);
      }
    } catch (err) {
      console.error('Error fetching farms:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFarms();
  }, []);

  const handleOpenAdd = (farm = null) => {
    if (farm) {
      setEditingFarm(farm);
      setFormData({
        name: farm.name,
        farmType: farm.farmType || 'cow',
        location: farm.location || '',
        packageStatus: farm.packageStatus || 'active',
      });
    } else {
      setEditingFarm(null);
      setFormData({
        name: '',
        farmType: 'poultry',
        location: '',
        packageStatus: 'active',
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
      const pkg = PACKAGES[formData.farmType] || PACKAGES.cow;
      const payload = {
        ...formData,
        packagePlan: pkg.id,
        monthlyFee: pkg.fee,
      };
      if (editingFarm) {
        await api.put(`/farms/${editingFarm._id}`, payload);
      } else {
        await api.post('/farms', payload);
      }
      setIsModalOpen(false);
      fetchFarms();
      refreshFarms();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save farm package');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (farm) => {
    if (!window.confirm(`Remove farm "${farm.name}" and its package?`)) return;
    try {
      await api.delete(`/farms/${farm._id}`);
      fetchFarms();
      refreshFarms();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove farm');
    }
  };

  const selectedPkg = PACKAGES[formData.farmType] || PACKAGES.cow;

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>My Farms &amp; Per-Farm Packages</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              {farms.length} ACTIVE FARMS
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
          title="Active Farms"
          value={farms.length}
          subtitle="Each farm has its own package"
          icon={Building2}
          color="emerald"
        />
        <MetricCard
          title="Total Monthly Package Fee"
          value={`৳${totalMonthlyBilling.toLocaleString()}/mo`}
          subtitle="Combined across all your farms"
          icon={Package}
          color="sky"
        />
        <MetricCard
          title="Available Animal Panels"
          value="5 Panels"
          subtitle="Dairy, Poultry, Goat, Sheep, Buffalo"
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
            const pkg = PACKAGES[farm.farmType] || PACKAGES.cow;
            const panelPath =
              farm.farmType === 'mixed' ? '/animals' : `/panel/${farm.farmType}`;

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
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {farm.packageStatus}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-sm bg-slate-50 border border-slate-200">
                    <div className="flex items-baseline justify-between">
                      <span className="text-xs font-bold text-slate-800">{pkg.label}</span>
                      <span className="font-mono font-black text-emerald-700 text-sm">
                        ৳{farm.monthlyFee}/mo
                      </span>
                    </div>
                    <ul className="mt-1.5 space-y-0.5 text-[11px] text-slate-600">
                      {pkg.features.map((f, i) => (
                        <li key={i} className="flex items-center gap-1.5">
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => navigate(panelPath)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition cursor-pointer"
                  >
                    <span>Open {farm.farmType.toUpperCase()} Panel</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>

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
                      title="Edit Farm / Package"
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

      {/* Add / Edit Farm Package Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editingFarm ? 'Edit Farm & Package' : 'Add New Farm & Select Package'}
        eyebrow="FARM PACKAGE"
        icon={Package}
      >
        {formError && (
          <div className="mb-3 p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Farm Name *</label>
            <input
              type="text"
              required
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="e.g. Mayer Doa Poultry Farm / Green Dairy Unit 2"
              className="w-full px-3 py-1.5"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Animal Type / Package *
              </label>
              <select
                value={formData.farmType}
                onChange={(e) => setFormData({ ...formData, farmType: e.target.value })}
                className="w-full px-3 py-1.5"
              >
                <option value="cow">Dairy / Cattle Farm (৳499/mo)</option>
                <option value="poultry">Poultry Farm (৳499/mo)</option>
                <option value="goat">Goat Farm (৳399/mo)</option>
                <option value="sheep">Sheep Farm (৳399/mo)</option>
                <option value="buffalo">Buffalo Farm (৳499/mo)</option>
                <option value="mixed">Multi-Species Bundle (৳899/mo)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Location (Optional)</label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g. Savar, Dhaka"
                className="w-full px-3 py-1.5"
              />
            </div>
          </div>

          <div className="p-3 rounded-sm bg-emerald-50 border border-emerald-200 space-y-1">
            <div className="flex items-center justify-between font-bold text-emerald-900">
              <span>{selectedPkg.label}</span>
              <span className="font-mono">৳{selectedPkg.fee} / month</span>
            </div>
            <p className="text-[11px] text-emerald-800">
              Includes dedicated {formData.farmType.toUpperCase()} panel, ration formulation, and cashbox sync.
            </p>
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
              {submitting ? 'Saving...' : editingFarm ? 'Update Farm Package' : 'Activate Farm Package'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
