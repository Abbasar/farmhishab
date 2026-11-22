import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Package,
  Layers,
  Edit2,
  Trash2,
  ArrowUpDown,
  TrendingUp,
  AlertCircle,
  CheckCircle,
} from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

  // Add/Edit Form
  const initialForm = {
    name: '',
    category: 'Energy Grain',
    stockQuantity: '',
    unit: 'kg',
    costPerKg: '',
    minThreshold: '50',
    nutritionalValues: {
      dryMatter: '90',
      crudeProtein: '12',
      metabolizableEnergy: '11',
      crudeFiber: '6',
      calcium: '0.2',
      phosphorus: '0.3',
    },
    supplier: '',
    notes: '',
  };
  const [formData, setFormData] = useState(initialForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Stock Adjust Form
  const [adjustData, setAdjustData] = useState({
    amount: '',
    action: 'add', // 'add' or 'deduct'
  });

  const fetchInventory = async () => {
    try {
      setLoading(true);
      const params = {};
      if (categoryFilter !== 'all') params.category = categoryFilter;
      if (lowStockOnly) params.lowStockOnly = 'true';
      if (search) params.search = search;

      const res = await api.get('/inventory', { params });
      if (res.data.success) {
        setItems(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching inventory:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInventory();
  }, [categoryFilter, lowStockOnly]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchInventory();
  };

  const handleOpenAdd = (item = null) => {
    if (item) {
      setSelectedItem(item);
      setFormData({
        name: item.name,
        category: item.category,
        stockQuantity: item.stockQuantity,
        unit: item.unit || 'kg',
        costPerKg: item.costPerKg,
        minThreshold: item.minThreshold,
        nutritionalValues: {
          dryMatter: item.nutritionalValues?.dryMatter ?? '90',
          crudeProtein: item.nutritionalValues?.crudeProtein ?? '12',
          metabolizableEnergy: item.nutritionalValues?.metabolizableEnergy ?? '11',
          crudeFiber: item.nutritionalValues?.crudeFiber ?? '6',
          calcium: item.nutritionalValues?.calcium ?? '0.2',
          phosphorus: item.nutritionalValues?.phosphorus ?? '0.3',
        },
        supplier: item.supplier || '',
        notes: item.notes || '',
      });
    } else {
      setSelectedItem(null);
      setFormData(initialForm);
    }
    setFormError('');
    setIsAddModalOpen(true);
  };

  const handleOpenAdjust = (item) => {
    setSelectedItem(item);
    setAdjustData({ amount: '', action: 'add' });
    setIsAdjustModalOpen(true);
  };

  const handleSubmitItem = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (selectedItem) {
        await api.put(`/inventory/${selectedItem._id}`, formData);
      } else {
        await api.post('/inventory', formData);
      }
      setIsAddModalOpen(false);
      fetchInventory();
    } catch (err) {
      setFormError(
        err.response?.data?.message || 'Failed to save feed item'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleStockAdjustment = async (e) => {
    e.preventDefault();
    try {
      await api.patch(`/inventory/${selectedItem._id}/stock`, adjustData);
      setIsAdjustModalOpen(false);
      fetchInventory();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to adjust stock');
    }
  };

  const handleDeleteItem = async (id, name) => {
    if (window.confirm(`Are you sure you want to remove "${name}" from inventory?`)) {
      try {
        await api.delete(`/inventory/${id}`);
        fetchInventory();
      } catch (err) {
        alert(err.response?.data?.message || 'Failed to delete feed item');
      }
    }
  };

  const lowStockCount = items.filter(
    (item) => item.stockQuantity <= item.minThreshold
  ).length;

  return (
    <div className="flex-1 p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Feed & Nutritional Inventory
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Track feed ingredients, dry matter, crude protein %, energy and stock levels
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold shadow-md shadow-emerald-600/30 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Feed Ingredient</span>
        </button>
      </div>

      {/* Low stock alert bar if any items low */}
      {lowStockCount > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
            <div>
              <span className="font-bold">
                Low Stock Warning: {lowStockCount} feed ingredient(s) are below threshold!
              </span>
              <p className="text-rose-600 mt-0.5">
                Restock soon to ensure uninterrupted livestock ration formulation.
              </p>
            </div>
          </div>
          <button
            onClick={() => setLowStockOnly(!lowStockOnly)}
            className="px-3 py-1.5 rounded-xl bg-rose-600 text-white font-semibold text-xs hover:bg-rose-700 transition"
          >
            {lowStockOnly ? 'Show All Feeds' : 'Filter Low Stock'}
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search feed ingredients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5" />
            <span className="font-medium">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="all">All Categories</option>
              <option value="Green Forage">Green Forage</option>
              <option value="Dry Roughage">Dry Roughage</option>
              <option value="Energy Grain">Energy Grain</option>
              <option value="Protein Cake/Meal">Protein Cake/Meal</option>
              <option value="Agro Byproduct">Agro Byproduct</option>
              <option value="Mineral & Vitamin">Mineral & Vitamin</option>
            </select>
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded text-emerald-600 focus:ring-emerald-500 w-4 h-4"
            />
            <span>Low Stock Only</span>
          </label>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-600 uppercase font-semibold text-[11px] tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Feed Ingredient</th>
                <th className="px-5 py-3.5">Category</th>
                <th className="px-5 py-3.5">Available Stock</th>
                <th className="px-5 py-3.5">Cost / kg</th>
                <th className="px-5 py-3.5">Dry Matter (DM)</th>
                <th className="px-5 py-3.5">Crude Protein (CP)</th>
                <th className="px-5 py-3.5">Energy (ME)</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-600">
                    Loading inventory feed data...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-600">
                    No feed items found. Click "Add Feed Ingredient" to populate your inventory.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
                  const isLow = item.stockQuantity <= item.minThreshold;
                  return (
                    <tr
                      key={item._id}
                      className={`hover:bg-slate-50/70 transition duration-150 ${
                        isLow ? 'bg-rose-50/20' : ''
                      }`}
                    >
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900 text-sm">
                          {item.name}
                        </div>
                        {item.supplier && (
                          <div className="text-slate-600 text-[11px]">
                            Supplier: {item.supplier}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className="inline-block px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-700 border border-slate-200">
                          {item.category}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-extrabold text-sm ${
                              isLow ? 'text-rose-600' : 'text-slate-900'
                            }`}
                          >
                            {item.stockQuantity} {item.unit}
                          </span>
                          {isLow && (
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                              LOW
                            </span>
                          )}
                        </div>
                        <span className="text-[10px] text-slate-600">
                          Min: {item.minThreshold} {item.unit}
                        </span>
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-800">
                        ৳{item.costPerKg}
                      </td>
                      <td className="px-5 py-4 font-medium text-slate-700">
                        {item.nutritionalValues?.dryMatter}%
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-bold text-emerald-700">
                          {item.nutritionalValues?.crudeProtein}% CP
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-medium text-sky-700">
                          {item.nutritionalValues?.metabolizableEnergy} MJ/kg
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenAdjust(item)}
                            title="Adjust Stock Quantity"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition"
                          >
                            <ArrowUpDown className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenAdd(item)}
                            title="Edit Feed Item"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item._id, item.name)}
                            title="Delete Feed Item"
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Feed Item Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={selectedItem ? 'Edit Feed Ingredient' : 'Add Feed Ingredient'}
        maxWidth="max-w-3xl"
      >
        {formError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitItem} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Ingredient Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="e.g. Maize Grain / Soybean Meal"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Category *
              </label>
              <select
                value={formData.category}
                onChange={(e) =>
                  setFormData({ ...formData, category: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                <option value="Green Forage">Green Forage</option>
                <option value="Dry Roughage">Dry Roughage</option>
                <option value="Energy Grain">Energy Grain</option>
                <option value="Protein Cake/Meal">Protein Cake/Meal</option>
                <option value="Agro Byproduct">Agro Byproduct</option>
                <option value="Mineral & Vitamin">Mineral & Vitamin</option>
                <option value="Commercial Feed">Commercial Feed</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Cost per kg (৳) *
              </label>
              <input
                type="number"
                step="0.1"
                required
                min="0"
                value={formData.costPerKg}
                onChange={(e) =>
                  setFormData({ ...formData, costPerKg: e.target.value })
                }
                placeholder="42"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Stock Quantity *
              </label>
              <input
                type="number"
                required
                min="0"
                value={formData.stockQuantity}
                onChange={(e) =>
                  setFormData({ ...formData, stockQuantity: e.target.value })
                }
                placeholder="500"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Stock Unit
              </label>
              <input
                type="text"
                value={formData.unit}
                onChange={(e) =>
                  setFormData({ ...formData, unit: e.target.value })
                }
                placeholder="kg"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Min Alert Threshold (kg)
              </label>
              <input
                type="number"
                min="0"
                value={formData.minThreshold}
                onChange={(e) =>
                  setFormData({ ...formData, minThreshold: e.target.value })
                }
                placeholder="50"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          {/* Nutritional Profile Section */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <h4 className="font-bold text-slate-800 text-xs flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>Nutritional Composition (Dry Matter Basis)</span>
            </h4>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-slate-600 mb-1">Dry Matter (DM %)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={formData.nutritionalValues.dryMatter}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      nutritionalValues: {
                        ...formData.nutritionalValues,
                        dryMatter: e.target.value,
                      },
                    })
                  }
                  placeholder="90"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1">Crude Protein (CP %)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={formData.nutritionalValues.crudeProtein}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      nutritionalValues: {
                        ...formData.nutritionalValues,
                        crudeProtein: e.target.value,
                      },
                    })
                  }
                  placeholder="12.5"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1">Energy (ME MJ/kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={formData.nutritionalValues.metabolizableEnergy}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      nutritionalValues: {
                        ...formData.nutritionalValues,
                        metabolizableEnergy: e.target.value,
                      },
                    })
                  }
                  placeholder="11.2"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1">Crude Fiber (CF %)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={formData.nutritionalValues.crudeFiber}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      nutritionalValues: {
                        ...formData.nutritionalValues,
                        crudeFiber: e.target.value,
                      },
                    })
                  }
                  placeholder="6.0"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1">Calcium (Ca %)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.nutritionalValues.calcium}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      nutritionalValues: {
                        ...formData.nutritionalValues,
                        calcium: e.target.value,
                      },
                    })
                  }
                  placeholder="0.2"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </div>

              <div>
                <label className="block text-slate-600 mb-1">Phosphorus (P %)</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max="100"
                  value={formData.nutritionalValues.phosphorus}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      nutritionalValues: {
                        ...formData.nutritionalValues,
                        phosphorus: e.target.value,
                      },
                    })
                  }
                  placeholder="0.3"
                  className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Supplier
              </label>
              <input
                type="text"
                value={formData.supplier}
                onChange={(e) =>
                  setFormData({ ...formData, supplier: e.target.value })
                }
                placeholder="Mill or merchant name"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Notes
              </label>
              <input
                type="text"
                value={formData.notes}
                onChange={(e) =>
                  setFormData({ ...formData, notes: e.target.value })
                }
                placeholder="Quality or storage details"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl"
              />
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setIsAddModalOpen(false)}
              className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition"
            >
              {submitting ? 'Saving...' : selectedItem ? 'Update Feed Item' : 'Add Feed Item'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Quick Adjust Stock Modal */}
      {selectedItem && (
        <Modal
          isOpen={isAdjustModalOpen}
          onClose={() => setIsAdjustModalOpen(false)}
          title={`Adjust Stock: ${selectedItem.name}`}
          maxWidth="max-w-md"
        >
          <div className="mb-4 p-3 rounded-xl bg-slate-50 border border-slate-200 flex justify-between text-xs">
            <span className="text-slate-600">Current Stock:</span>
            <span className="font-extrabold text-slate-900">
              {selectedItem.stockQuantity} {selectedItem.unit}
            </span>
          </div>

          <form onSubmit={handleStockAdjustment} className="space-y-4 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Adjustment Action
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setAdjustData({ ...adjustData, action: 'add' })
                  }
                  className={`py-2 px-3 rounded-xl font-semibold border text-center transition ${
                    adjustData.action === 'add'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  + Add Stock (Delivery)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setAdjustData({ ...adjustData, action: 'deduct' })
                  }
                  className={`py-2 px-3 rounded-xl font-semibold border text-center transition ${
                    adjustData.action === 'deduct'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  - Deduct Stock (Feed Used)
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Quantity ({selectedItem.unit}) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                required
                value={adjustData.amount}
                onChange={(e) =>
                  setAdjustData({ ...adjustData, amount: e.target.value })
                }
                placeholder="e.g. 50"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setIsAdjustModalOpen(false)}
                className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-600 text-white rounded-xl font-semibold hover:bg-emerald-700 transition"
              >
                Apply Adjustment
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
