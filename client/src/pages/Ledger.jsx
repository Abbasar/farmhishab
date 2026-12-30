import React, { useState, useEffect } from 'react';
import {
  DollarSign,
  Plus,
  Search,
  Filter,
  TrendingUp,
  TrendingDown,
  Trash2,
  Edit2,
  Calendar,
  AlertCircle,
  ReceiptText,
  Printer,
} from 'lucide-react';
import api from '../api/axios';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import MetricCard from '../components/MetricCard';
import { useFarm } from '../context/FarmContext';

export default function Ledger() {
  const { activeFarm, farms } = useFarm();
  const [scope, setScope] = useState('farm');
  const [transactions, setTransactions] = useState([]);
  const [summary, setSummary] = useState(null);
  const [cashboxes, setCashboxes] = useState([]);
  const [loading, setLoading] = useState(true);

  const [typeFilter, setTypeFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [search, setSearch] = useState('');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const initialForm = {
    type: 'income',
    category: 'milk_sale',
    amount: '',
    date: new Date().toISOString().split('T')[0],
    paymentMethod: 'cash',
    cashboxId: '',
    reference: '',
    notes: '',
  };
  const [formData, setFormData] = useState(initialForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const params = { scope };
      if (typeFilter !== 'all') params.type = typeFilter;
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (startDate) params.startDate = startDate;
      if (endDate) params.endDate = endDate;
      if (search) params.search = search;

      const [txRes, sumRes, boxRes] = await Promise.all([
        api.get('/transactions', { params }),
        api.get('/transactions/summary', { params: { scope } }),
        api.get('/cashboxes', { params: { scope } }),
      ]);

      if (txRes.data.success) setTransactions(txRes.data.data);
      if (sumRes.data.success) setSummary(sumRes.data.data);
      if (boxRes.data.success) setCashboxes(boxRes.data.data);
    } catch (err) {
      console.error('Error fetching transactions:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTransactions();
  }, [typeFilter, categoryFilter, startDate, endDate, scope]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchTransactions();
  };

  const [editingTxId, setEditingTxId] = useState(null);

  const handleOpenAdd = (tx = null) => {
    const defBox = cashboxes.find((b) => b.isDefault) || cashboxes[0];
    if (tx) {
      setEditingTxId(tx._id);
      setFormData({
        type: tx.type || 'income',
        category: tx.category || 'milk_sale',
        amount: String(tx.amount ?? ''),
        date: tx.date ? new Date(tx.date).toISOString().split('T')[0] : new Date().toISOString().split('T')[0],
        paymentMethod: tx.paymentMethod || 'cash',
        cashboxId: tx.cashboxId || (defBox ? defBox._id : ''),
        reference: tx.reference || '',
        notes: tx.notes || '',
      });
    } else {
      setEditingTxId(null);
      setFormData({
        ...initialForm,
        cashboxId: defBox ? defBox._id : '',
      });
    }
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleSubmitTransaction = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (editingTxId) {
        await api.put(`/transactions/${editingTxId}`, formData);
      } else {
        await api.post('/transactions', formData);
      }
      setIsAddModalOpen(false);
      setEditingTxId(null);
      fetchTransactions();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save transaction');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteTransaction = async (id) => {
    if (window.confirm('Are you sure you want to delete this transaction entry?')) {
      try {
        await api.delete(`/transactions/${id}`);
        fetchTransactions();
      } catch (err) {
        alert(err.response?.data?.message || 'Failed to delete entry');
      }
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Farm Financial Ledger &amp; Accounting</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              {transactions.length} ENTRIES
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Track daily milk revenue, livestock sales, feed costs, medicines, and operational expenses
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto no-print">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold border border-slate-300 transition cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-slate-600" />
            <span>Print / PDF</span>
          </button>
          <button
            onClick={() => handleOpenAdd()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log New Transaction</span>
          </button>
        </div>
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
            All Farms Combined (সকল খামারের মোট হিসাব)
          </button>
        </div>
      )}

      {/* Summary KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <MetricCard
            title="Total Revenue"
            value={`৳${summary.totalIncome.toLocaleString()}`}
            subtitle="Milk sales, animal sales & products"
            icon={TrendingUp}
            colorScheme="emerald"
            badge="INCOME"
          />
          <MetricCard
            title="Total Expenses"
            value={`৳${summary.totalExpense.toLocaleString()}`}
            subtitle="Feed, vaccines, labor & utilities"
            icon={TrendingDown}
            colorScheme="rose"
            badge="EXPENSE"
          />
          <MetricCard
            title="Net Farm Balance"
            value={`${summary.netBalance >= 0 ? '+' : '-'}৳${Math.abs(summary.netBalance).toLocaleString()}`}
            subtitle={summary.netBalance >= 0 ? 'Profitable cash flow' : 'Deficit balance'}
            icon={DollarSign}
            colorScheme={summary.netBalance >= 0 ? 'emerald' : 'rose'}
            badge={summary.netBalance >= 0 ? 'SURPLUS' : 'DEFICIT'}
          />
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-3 rounded-sm border border-slate-200 shadow-xs flex flex-col lg:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative w-full lg:w-72">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search notes, reference..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto">
          <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-sm border border-slate-200">
            {['all', 'income', 'expense'].map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-2.5 py-1 text-xs rounded-sm capitalize transition cursor-pointer ${
                  typeFilter === t
                    ? 'bg-white text-slate-900 font-semibold shadow-xs border border-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t === 'all' ? 'All' : t}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="milk_sale">Milk Sale</option>
              <option value="animal_sale">Animal Sale</option>
              <option value="feed_purchase">Feed Purchase</option>
              <option value="medicine_treatment">Medicine &amp; Vaccines</option>
              <option value="veterinary_service">Veterinary Service</option>
              <option value="labor_wages">Labor Wages</option>
              <option value="equipment_maintenance">Equipment</option>
              <option value="other_income">Other Income</option>
              <option value="other_expense">Other Expense</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2 py-1 text-xs font-mono"
            />
            <span className="text-slate-400">—</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2 py-1 text-xs font-mono"
            />
          </div>
        </div>
      </div>

      {/* Dense Enterprise Transactions Table */}
      <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[11px] tracking-wider">
              <tr>
                <th className="py-2.5 px-3 text-center w-12">#</th>
                <th className="py-2.5 px-3">Date</th>
                <th className="py-2.5 px-3">Type &amp; Category</th>
                <th className="py-2.5 px-3">Description &amp; Reference</th>
                <th className="py-2.5 px-3">Method</th>
                <th className="py-2.5 px-3 text-right">Amount (৳)</th>
                <th className="py-2.5 px-3 text-center w-16">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500 font-mono">
                    LOADING FINANCIAL LEDGER...
                  </td>
                </tr>
              ) : transactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    No transactions found for the selected criteria.
                  </td>
                </tr>
              ) : (
                transactions.map((tx, idx) => (
                  <tr key={tx._id} className="hover:bg-slate-50/80 transition duration-150">
                    <td className="py-2.5 px-3 text-center">
                      <span className="inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-sm bg-slate-100 border border-slate-200 font-mono font-bold text-slate-700 text-[11px]">
                        {idx + 1}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 whitespace-nowrap">
                      {new Date(tx.date).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <Badge type="transaction" value={tx.type} />
                        <span className="font-semibold text-slate-800 capitalize">
                          {tx.category.replace(/_/g, ' ')}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-slate-900">{tx.notes || '—'}</p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                        {scope === 'all' && tx.farmName && (
                          <span className="text-[9px] font-mono font-bold uppercase px-1.5 py-0.2 rounded-sm bg-sky-50 text-sky-700 border border-sky-200">
                            {tx.farmName}
                          </span>
                        )}
                        {tx.reference && (
                          <span className="text-[10px] text-slate-500 font-mono">
                            REF: {tx.reference}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 font-mono text-[11px] uppercase">
                      <div>{tx.paymentMethod.replace(/_/g, ' ')}</div>
                      {tx.cashboxName && (
                        <div className="text-[10px] text-emerald-700 font-semibold normal-case">
                          {tx.cashboxName}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      <span
                        className={`font-mono font-extrabold ${
                          tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}৳{tx.amount.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleOpenAdd(tx)}
                          className="p-1.5 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                          title="Edit Entry"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTransaction(tx._id)}
                          className="p-1.5 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                          title="Delete Entry"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Transaction Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setEditingTxId(null);
        }}
        title={editingTxId ? 'Edit Financial Transaction' : 'Record Financial Transaction'}
        eyebrow="LEDGER ENTRY"
        icon={ReceiptText}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitTransaction} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Transaction Flow *</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setFormData({ ...formData, type: 'income', category: 'milk_sale' })}
                className={`py-2 px-3 rounded-sm font-bold border text-center transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  formData.type === 'income'
                    ? 'bg-emerald-600 text-white border-emerald-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <TrendingUp className="w-3.5 h-3.5" />
                <span>Income (+)</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setFormData({ ...formData, type: 'expense', category: 'feed_purchase' })
                }
                className={`py-2 px-3 rounded-sm font-bold border text-center transition flex items-center justify-center gap-1.5 cursor-pointer ${
                  formData.type === 'expense'
                    ? 'bg-rose-600 text-white border-rose-600'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                }`}
              >
                <TrendingDown className="w-3.5 h-3.5" />
                <span>Expense (-)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={formData.category}
                onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                className="w-full px-3 py-1.5 capitalize"
              >
                {formData.type === 'income' ? (
                  <>
                    <option value="milk_sale">Milk Sale</option>
                    <option value="animal_sale">Animal / Livestock Sale</option>
                    <option value="other_income">Other Farm Revenue</option>
                  </>
                ) : (
                  <>
                    <option value="feed_purchase">Feed &amp; Fodder Purchase</option>
                    <option value="medicine_treatment">Medicine &amp; Vaccines</option>
                    <option value="veterinary_service">Veterinary Fees</option>
                    <option value="labor_wages">Labor / Milker Wages</option>
                    <option value="equipment_maintenance">Equipment &amp; Maintenance</option>
                    <option value="utility_bills">Electricity &amp; Water</option>
                    <option value="other_expense">Other Farm Expense</option>
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Amount (৳) *</label>
              <input
                type="number"
                step="0.01"
                min="1"
                required
                value={formData.amount}
                onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                placeholder="4200"
                className="w-full px-3 py-1.5 font-mono font-bold"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Date *</label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Payment Method</label>
              <select
                value={formData.paymentMethod}
                onChange={(e) => setFormData({ ...formData, paymentMethod: e.target.value })}
                className="w-full px-3 py-1.5 capitalize"
              >
                <option value="cash">Cash</option>
                <option value="mobile_banking">Mobile Banking (bKash/Nagad)</option>
                <option value="bank_transfer">Bank Transfer</option>
                <option value="check">Check</option>
                <option value="credit">Credit / Payable</option>
              </select>
            </div>
          </div>

          {cashboxes.length > 0 && (
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Cashbox / Wallet (Auto-updates Balance)
              </label>
              <select
                value={formData.cashboxId}
                onChange={(e) => setFormData({ ...formData, cashboxId: e.target.value })}
                className="w-full px-3 py-1.5 font-medium"
              >
                {cashboxes.map((box) => (
                  <option key={box._id} value={box._id}>
                    {box.name} {box.isDefault ? '(Default)' : ''} — ৳{Number(box.balance).toLocaleString()}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Receipt / Invoice Reference (Optional)
            </label>
            <input
              type="text"
              value={formData.reference}
              onChange={(e) => setFormData({ ...formData, reference: e.target.value })}
              placeholder="e.g. INV-2026-401 / PO-982"
              className="w-full px-3 py-1.5 font-mono"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Description / Notes</label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="e.g. Sold 60L raw milk to dairy depot @ 70 BDT/L"
              className="w-full px-3 py-1.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold border border-emerald-600 transition cursor-pointer"
            >
              {submitting ? 'Recording...' : 'Record Transaction'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
