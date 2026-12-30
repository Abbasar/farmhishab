import React, { useState, useEffect } from 'react';
import {
  Lock,
  Users,
  Plus,
  Trash2,
  Bell,
  MessageCircle,
  CheckCircle2,
  AlertCircle,
  Shield,
} from 'lucide-react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { useFarm } from '../context/FarmContext';

export default function Settings() {
  const { user } = useAuth();
  const { activeFarm } = useFarm();

  // Password Change State
  const [pwForm, setPwForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [pwStatus, setPwStatus] = useState({ type: '', msg: '' });
  const [pwSaving, setPwSaving] = useState(false);

  // Staff Management State
  const [staff, setStaff] = useState([]);
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    staffRole: 'manager',
  });
  const [staffError, setStaffError] = useState('');
  const [staffSaving, setStaffSaving] = useState(false);

  // Alerts State
  const [alerts, setAlerts] = useState({ vaccinations: [], feedAlerts: [] });

  const isOwner = !user?.parentOwnerId;

  const fetchData = async () => {
    try {
      const [staffRes, statsRes] = await Promise.all([
        api.get('/staff'),
        api.get('/dashboard/stats'),
      ]);
      if (staffRes.data.success) setStaff(staffRes.data.data || []);
      if (statsRes.data.success) {
        setAlerts({
          vaccinations: statsRes.data.data?.upcomingVaccinations || [],
          feedAlerts: statsRes.data.data?.feedStockAlerts?.items || [],
        });
      }
    } catch (err) {
      console.error('Error loading settings data:', err);
    }
  };

  useEffect(() => {
    fetchData();
  }, [activeFarm?._id]);

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwStatus({ type: '', msg: '' });
    if (pwForm.newPassword !== pwForm.confirmPassword) {
      setPwStatus({ type: 'error', msg: 'New passwords do not match!' });
      return;
    }
    setPwSaving(true);
    try {
      const res = await api.put('/auth/change-password', {
        currentPassword: pwForm.currentPassword,
        newPassword: pwForm.newPassword,
      });
      if (res.data.success) {
        setPwStatus({ type: 'success', msg: res.data.message });
        setPwForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      }
    } catch (err) {
      setPwStatus({
        type: 'error',
        msg: err.response?.data?.message || 'Failed to update password',
      });
    } finally {
      setPwSaving(false);
    }
  };

  const handleAddStaff = async (e) => {
    e.preventDefault();
    setStaffError('');
    setStaffSaving(true);
    try {
      const res = await api.post('/staff', staffForm);
      if (res.data.success) {
        setStaffForm({ name: '', email: '', phone: '', password: '', staffRole: 'manager' });
        fetchData();
      }
    } catch (err) {
      setStaffError(err.response?.data?.message || 'Failed to add staff member');
    } finally {
      setStaffSaving(false);
    }
  };

  const handleDeleteStaff = async (member) => {
    if (!window.confirm(`Remove staff access for "${member.name}"?`)) return;
    try {
      await api.delete(`/staff/${member._id}`);
      fetchData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove staff');
    }
  };

  const sendWhatsAppAlert = (text) => {
    const phone = (user?.phone || '').replace(/[^0-9]/g, '');
    const waUrl = `https://wa.me/${phone.startsWith('88') ? phone : phone ? `88${phone}` : ''}?text=${encodeURIComponent(
      text
    )}`;
    window.open(waUrl, '_blank');
  };

  return (
    <div className="space-y-4">
      <div className="bg-white p-3.5 rounded-sm border border-slate-200 shadow-xs">
        <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
          <Shield className="w-4 h-4 text-emerald-600" />
          <span>Account Security, Staff &amp; Alerts</span>
        </h1>
        <p className="text-[11px] text-slate-500 mt-0.5">
          Manage your password, farm manager/vet staff logins, and WhatsApp vaccination reminders.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Change Password Card */}
        <div className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs space-y-3">
          <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
            <Lock className="w-3.5 h-3.5 text-emerald-600" />
            <span>Change Password</span>
          </h2>

          {pwStatus.msg && (
            <div
              className={`p-2.5 rounded-sm border text-xs flex items-center gap-2 ${
                pwStatus.type === 'success'
                  ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border-rose-200 text-rose-700'
              }`}
            >
              {pwStatus.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              )}
              <span>{pwStatus.msg}</span>
            </div>
          )}

          <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Current Password *</label>
              <input
                type="password"
                required
                value={pwForm.currentPassword}
                onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })}
                className="w-full px-3 py-1.5"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">New Password *</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.newPassword}
                  onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })}
                  className="w-full px-3 py-1.5"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={pwForm.confirmPassword}
                  onChange={(e) => setPwForm({ ...pwForm, confirmPassword: e.target.value })}
                  className="w-full px-3 py-1.5"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={pwSaving}
              className="px-4 py-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 text-white font-semibold transition cursor-pointer"
            >
              {pwSaving ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        </div>

        {/* Vaccine & Stock WhatsApp Reminders */}
        <div className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs space-y-3">
          <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2 border-b border-slate-100 pb-2">
            <Bell className="w-3.5 h-3.5 text-amber-600" />
            <span>Vaccination &amp; Expiry Alerts (WhatsApp / SMS Ready)</span>
          </h2>

          {alerts.vaccinations.length === 0 && alerts.feedAlerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-4 text-center">
              All vaccinations and feed stock levels are currently up to date!
            </p>
          ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto">
              {alerts.vaccinations.map((v, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-sm border border-amber-200 bg-amber-50/50 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">
                      {v.vaccineName} — {v.tagId}
                    </p>
                    <p className="text-[11px] font-mono text-amber-800">
                      {v.isOverdue
                        ? `OVERDUE (${Math.abs(v.daysRemaining)}d ago)`
                        : `Due in ${v.daysRemaining} days`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      sendWhatsAppAlert(
                        `FarmHishab Reminder: Vaccine "${v.vaccineName}" for ${v.tagId} (${v.animalName}) is ${
                          v.isOverdue ? 'OVERDUE' : `due in ${v.daysRemaining} days`
                        }.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] cursor-pointer shrink-0"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              ))}
              {alerts.feedAlerts.map((f, idx) => (
                <div
                  key={`f-${idx}`}
                  className="p-2.5 rounded-sm border border-rose-200 bg-rose-50/50 flex items-center justify-between gap-2 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900">Low Feed: {f.name}</p>
                    <p className="text-[11px] font-mono text-rose-700">
                      Remaining: {f.stockQuantity} {f.unit} (Min: {f.minThreshold})
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      sendWhatsAppAlert(
                        `FarmHishab Stock Alert: "${f.name}" is running low (${f.stockQuantity} ${f.unit} left). Please reorder.`
                      )
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] cursor-pointer shrink-0"
                  >
                    <MessageCircle className="w-3 h-3" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Staff & Manager Accounts */}
      {isOwner && (
        <div className="bg-white p-4 rounded-sm border border-slate-200 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-2">
            <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
              <Users className="w-3.5 h-3.5 text-emerald-600" />
              <span>Farm Staff &amp; Manager Accounts</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Give your Farm Manager, Veterinarian, or Worker their own login to record daily milk, eggs, and expenses.
            </p>
          </div>

          {staffError && (
            <div className="p-2.5 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-500 shrink-0" />
              <span>{staffError}</span>
            </div>
          )}

          <form onSubmit={handleAddStaff} className="grid grid-cols-1 sm:grid-cols-5 gap-2.5 text-xs">
            <input
              type="text"
              required
              placeholder="Staff Name *"
              value={staffForm.name}
              onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
              className="px-2.5 py-1.5"
            />
            <input
              type="email"
              required
              placeholder="Login Email *"
              value={staffForm.email}
              onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
              className="px-2.5 py-1.5"
            />
            <input
              type="password"
              required
              minLength={6}
              placeholder="Password (min 6) *"
              value={staffForm.password}
              onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })}
              className="px-2.5 py-1.5"
            />
            <select
              value={staffForm.staffRole}
              onChange={(e) => setStaffForm({ ...staffForm, staffRole: e.target.value })}
              className="px-2.5 py-1.5"
            >
              <option value="manager">Farm Manager</option>
              <option value="vet">Veterinarian</option>
              <option value="worker">Field Worker</option>
            </select>
            <button
              type="submit"
              disabled={staffSaving}
              className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{staffSaving ? 'Adding...' : 'Add Staff'}</span>
            </button>
          </form>

          <div className="overflow-x-auto border border-slate-200 rounded-sm">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px] uppercase">
                <tr>
                  <th className="py-2 px-3">Name</th>
                  <th className="py-2 px-3">Email</th>
                  <th className="py-2 px-3">Role</th>
                  <th className="py-2 px-3 text-center">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {staff.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-5 text-center text-slate-500">
                      No staff members added yet.
                    </td>
                  </tr>
                ) : (
                  staff.map((m) => (
                    <tr key={m._id} className="hover:bg-slate-50">
                      <td className="py-2 px-3 font-bold text-slate-900">{m.name}</td>
                      <td className="py-2 px-3 font-mono text-slate-600">{m.email}</td>
                      <td className="py-2 px-3">
                        <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono uppercase bg-slate-100 border border-slate-200 text-slate-700 font-semibold">
                          {m.staffRole}
                        </span>
                      </td>
                      <td className="py-2 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteStaff(m)}
                          className="p-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                          title="Remove Staff"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
