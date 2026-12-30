import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Filter,
  AlertTriangle,
  Layers,
  Edit2,
  Trash2,
  ArrowUpDown,
  AlertCircle,
  Wheat,
  RefreshCw,
  CheckCircle2,
  Database,
} from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import { BD_FEED_DATABASE, findBdFeedMatch } from '../data/bdFeedDatabase';

export default function Inventory() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [selectedItem, setSelectedItem] = useState(null);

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
      metabolizableEnergy: '2600',
      crudeFiber: '6',
      calcium: '0.2',
      phosphorus: '0.3',
    },
    supplier: '',
    notes: '',
    recordExpense: true,
  };
  const [formData, setFormData] = useState(initialForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bdSyncStatus, setBdSyncStatus] = useState(null);
  const [showBdPicker, setShowBdPicker] = useState(false);
  const [bdSearchQuery, setBdSearchQuery] = useState('');

  const defaultNutrientUnits = {
    dryMatter: '%',
    crudeProtein: '%',
    metabolizableEnergy: 'kcal/kg',
    crudeFiber: '%',
    calcium: '%',
    phosphorus: '%',
  };
  const [nutrientUnits, setNutrientUnits] = useState(defaultNutrientUnits);

  const applyBdFeedPreset = (preset, overwriteName = false) => {
    setNutrientUnits(defaultNutrientUnits);
    setFormData((prev) => ({
      ...prev,
      name: overwriteName || !prev.name.trim() ? preset.name : prev.name,
      category: preset.category || prev.category,
      nutritionalValues: { ...preset.nutritionalValues },
    }));
    setBdSyncStatus({ name: preset.name, source: preset.source });
    setShowBdPicker(false);
  };

  const handleSyncFromBd = () => {
    const match = findBdFeedMatch(formData.name);
    if (match && !showBdPicker) {
      applyBdFeedPreset(match, false);
    } else {
      setBdSearchQuery(formData.name || '');
      setShowBdPicker((prev) => !prev);
    }
  };

  const convertToPercent = (val, unit) => {
    const num = Number(val) || 0;
    if (unit === 'g/kg') return Number((num / 10).toFixed(3));
    if (unit === 'mg/kg') return Number((num / 10000).toFixed(4));
    return num;
  };

  const convertToMJ = (val, unit) => {
    const num = Number(val) || 0;
    if (unit === 'kcal/kg') return Number((num * 0.004184).toFixed(2));
    if (unit === 'Mcal/kg') return Number((num * 4.184).toFixed(2));
    if (unit === '%') return Number((num * 0.15).toFixed(2)); // TDN% approx to ME MJ/kg
    return num;
  };

  const [adjustData, setAdjustData] = useState({
    amount: '',
    action: 'add',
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

  const isZeroNutrientMineral = (item) => {
    const n = (item?.name || '').toLowerCase();
    const c = (item?.category || '').toLowerCase();
    return (
      c.includes('mineral') ||
      n.includes('salt') ||
      n.includes('nacl') ||
      n.includes('lobon') ||
      n.includes('dcp') ||
      n.includes('limestone') ||
      n.includes('oyster') ||
      n.includes('shell') ||
      n.includes('chuna') ||
      n.includes('premix')
    );
  };

  const handleOpenAdd = (item = null) => {
    setNutrientUnits(defaultNutrientUnits);
    setBdSyncStatus(null);
    setShowBdPicker(false);
    setBdSearchQuery('');
    if (item) {
      setSelectedItem(item);
      const isMineral = isZeroNutrientMineral(item);
      const rawME = item.nutritionalValues?.metabolizableEnergy;
      setFormData({
        name: item.name,
        category: item.category,
        stockQuantity: item.stockQuantity,
        unit: item.unit || 'kg',
        costPerKg: item.costPerKg,
        minThreshold: item.minThreshold,
        nutritionalValues: {
          dryMatter: item.nutritionalValues?.dryMatter ?? '90',
          crudeProtein: isMineral ? '0' : item.nutritionalValues?.crudeProtein ?? '12',
          metabolizableEnergy: isMineral
            ? '0'
            : rawME !== undefined && rawME !== null && rawME !== ''
            ? String(Math.round(Number(rawME) * 239.006))
            : '2600',
          crudeFiber: isMineral ? '0' : item.nutritionalValues?.crudeFiber ?? '6',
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
      const nv = formData.nutritionalValues;
      const isMineral = isZeroNutrientMineral(formData);
      const payload = {
        ...formData,
        nutritionalValues: {
          dryMatter: convertToPercent(nv.dryMatter, nutrientUnits.dryMatter),
          crudeProtein: isMineral ? 0 : convertToPercent(nv.crudeProtein, nutrientUnits.crudeProtein),
          metabolizableEnergy: isMineral
            ? 0
            : convertToMJ(nv.metabolizableEnergy, nutrientUnits.metabolizableEnergy),
          crudeFiber: isMineral ? 0 : convertToPercent(nv.crudeFiber, nutrientUnits.crudeFiber),
          calcium: convertToPercent(nv.calcium, nutrientUnits.calcium),
          phosphorus: convertToPercent(nv.phosphorus, nutrientUnits.phosphorus),
        },
      };

      if (selectedItem) {
        await api.put(`/inventory/${selectedItem._id}`, payload);
      } else {
        await api.post('/inventory', payload);
      }
      setIsAddModalOpen(false);
      fetchInventory();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save feed item');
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

  const lowStockCount = items.filter((item) => item.stockQuantity <= item.minThreshold).length;

  return (
    <div className="space-y-4">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Feed &amp; Nutritional Inventory</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              {items.length} ITEMS
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Track feed ingredients, dry matter, crude protein %, energy and stock levels
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Feed Ingredient</span>
        </button>
      </div>

      {/* Low Stock Alert Strip */}
      {lowStockCount > 0 && (
        <div className="p-3 rounded-sm bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
            <div>
              <span className="font-bold">
                LOW STOCK ALERT: <span className="font-mono">{lowStockCount}</span> ingredient(s) below threshold
              </span>
              <span className="text-rose-600 ml-2 hidden sm:inline">
                • Restock soon to maintain ration formulation
              </span>
            </div>
          </div>
          <button
            onClick={() => setLowStockOnly(!lowStockOnly)}
            className="px-2.5 py-1 rounded-sm bg-rose-600 text-white font-mono font-semibold text-[11px] hover:bg-rose-700 border border-rose-600 transition cursor-pointer self-start sm:self-auto"
          >
            {lowStockOnly ? 'SHOW ALL FEEDS' : 'FILTER LOW STOCK'}
          </button>
        </div>
      )}

      {/* Filter & Search Bar */}
      <div className="bg-white p-3 rounded-sm border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search feed ingredients..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-mono font-semibold text-[11px] uppercase">Category:</span>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-2.5 py-1 text-xs"
            >
              <option value="all">All Categories</option>
              <option value="Green Forage">Green Forage</option>
              <option value="Dry Roughage">Dry Roughage</option>
              <option value="Energy Grain">Energy Grain</option>
              <option value="Protein Cake/Meal">Protein Cake/Meal</option>
              <option value="Agro Byproduct">Agro Byproduct</option>
              <option value="Mineral & Vitamin">Mineral &amp; Vitamin</option>
            </select>
          </div>

          <label className="flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded-xs text-emerald-600 w-3.5 h-3.5"
            />
            <span className="font-medium">Low Stock Only</span>
          </label>
        </div>
      </div>

      {/* Dense Enterprise Inventory Table */}
      <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[11px] tracking-wider">
              <tr>
                <th className="py-2.5 px-3 text-center w-12">#</th>
                <th className="py-2.5 px-3">Feed Ingredient</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3 text-right">Stock</th>
                <th className="py-2.5 px-3 text-right">Cost / kg</th>
                <th className="py-2.5 px-3 text-right">DM %</th>
                <th className="py-2.5 px-3 text-right">CP %</th>
                <th className="py-2.5 px-3 text-right">ME (kcal/kg)</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500 font-mono">
                    LOADING INVENTORY DATA...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-8 text-center text-slate-500">
                    No feed items found. Click &quot;Add Feed Ingredient&quot; to populate your inventory.
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => {
                  const isLow = item.stockQuantity <= item.minThreshold;
                  return (
                    <tr
                      key={item._id}
                      className={`hover:bg-slate-50/80 transition duration-150 ${
                        isLow ? 'bg-rose-50/30' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-sm bg-slate-100 border border-slate-200 font-mono font-bold text-slate-700 text-[11px]">
                          {idx + 1}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{item.name}</div>
                        {item.supplier && (
                          <div className="text-slate-500 text-[11px]">{item.supplier}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block px-2 py-0.5 rounded-sm text-[10px] font-mono font-semibold bg-slate-100 text-slate-700 border border-slate-200 uppercase">
                          {item.category}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {isLow && (
                            <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-sm bg-rose-50 text-rose-700 border border-rose-200">
                              LOW
                            </span>
                          )}
                          <span
                            className={`font-mono font-extrabold ${
                              isLow ? 'text-rose-700' : 'text-slate-900'
                            }`}
                          >
                            {item.stockQuantity} {item.unit}
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          MIN: {item.minThreshold} {item.unit}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        ৳{item.costPerKg}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-700">
                        {item.nutritionalValues?.dryMatter}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700">
                        {isZeroNutrientMineral(item) ? (
                          <span className="text-slate-400">0%</span>
                        ) : (
                          `${item.nutritionalValues?.crudeProtein}%`
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-semibold text-sky-700">
                        {isZeroNutrientMineral(item) ? (
                          <span className="text-slate-400">0</span>
                        ) : (
                          Math.round(
                            (Number(item.nutritionalValues?.metabolizableEnergy) || 0) * 239.006
                          ).toLocaleString()
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenAdjust(item)}
                            title="Adjust Stock Quantity"
                            className="p-1.5 rounded-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                          >
                            <ArrowUpDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenAdd(item)}
                            title="Edit Feed Item"
                            className="p-1.5 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item._id, item.name)}
                            title="Delete Feed Item"
                            className="p-1.5 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 transition cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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
        eyebrow="FEED INVENTORY"
        icon={Wheat}
        maxWidth="max-w-3xl"
      >
        {formError && (
          <div className="mb-4 p-3 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitItem} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Ingredient Name *</label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                placeholder="e.g. Maize Grain / Soybean Meal"
                className="w-full px-3 py-1.5"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Category *</label>
              <select
                value={formData.category}
                onChange={(e) => {
                  const newCat = e.target.value;
                  if (!selectedItem && !bdSyncStatus && newCat === 'Mineral & Vitamin') {
                    setFormData({
                      ...formData,
                      category: newCat,
                      nutritionalValues: {
                        ...formData.nutritionalValues,
                        dryMatter: '98',
                        crudeProtein: '0',
                        metabolizableEnergy: '0',
                        crudeFiber: '0',
                      },
                    });
                  } else {
                    setFormData({ ...formData, category: newCat });
                  }
                }}
                className="w-full px-3 py-1.5"
              >
                <option value="Green Forage">Green Forage</option>
                <option value="Dry Roughage">Dry Roughage</option>
                <option value="Energy Grain">Energy Grain</option>
                <option value="Protein Cake/Meal">Protein Cake/Meal</option>
                <option value="Agro Byproduct">Agro Byproduct</option>
                <option value="Mineral & Vitamin">Mineral &amp; Vitamin</option>
                <option value="Commercial Feed">Commercial Feed</option>
                <option value="Other">Other</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Cost per {formData.unit || 'kg'} (৳) *
              </label>
              <input
                type="number"
                step="0.1"
                required
                min="0"
                value={formData.costPerKg}
                onChange={(e) => setFormData({ ...formData, costPerKg: e.target.value })}
                placeholder="42"
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Stock Quantity *</label>
              <input
                type="number"
                required
                min="0"
                value={formData.stockQuantity}
                onChange={(e) => setFormData({ ...formData, stockQuantity: e.target.value })}
                placeholder="500"
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Stock Unit *</label>
              <select
                value={formData.unit}
                onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                className="w-full px-3 py-1.5 font-mono"
              >
                <option value="kg">kg (Kilogram)</option>
                <option value="g">g (Gram)</option>
                <option value="ton">ton (Metric Ton)</option>
                <option value="bag">bag (Bag / Sack)</option>
                <option value="liter">liter (L)</option>
                <option value="ml">ml (Milliliter)</option>
                <option value="bottle">bottle (Bottle)</option>
                <option value="pack">pack (Packet)</option>
                <option value="bale">bale (Hay / Straw Bale)</option>
                <option value="pcs">pcs (Pieces)</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Min Alert Threshold ({formData.unit || 'kg'})
              </label>
              <input
                type="number"
                min="0"
                value={formData.minThreshold}
                onChange={(e) => setFormData({ ...formData, minThreshold: e.target.value })}
                placeholder="50"
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>
          </div>

          <div className="p-3.5 rounded-sm bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="font-mono font-bold text-slate-700 text-[11px] uppercase flex items-center gap-1.5">
                <Layers className="w-3.5 h-3.5 text-emerald-600" />
                <span>Nutritional Composition (Dry Matter Basis)</span>
              </h4>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleSyncFromBd}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-[11px] transition cursor-pointer shadow-xs"
                  title="Auto-fill nutritional values from BLRI / BAU / DLS official Bangladesh feed table"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Sync from BLRI (BD)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBdSearchQuery('');
                    setShowBdPicker((prev) => !prev);
                  }}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-sm bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 font-semibold text-[11px] transition cursor-pointer"
                  title="Browse official Bangladesh feed ingredients"
                >
                  <Database className="w-3 h-3 text-slate-500" />
                  <span>{showBdPicker ? 'Close List' : 'BD Feed List'}</span>
                </button>
              </div>
            </div>

            {bdSyncStatus && (
              <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px]">
                <span className="flex items-center gap-1.5 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    Synced: <strong>{bdSyncStatus.name}</strong> ({bdSyncStatus.source})
                  </span>
                </span>
                <span className="font-mono text-[10px] text-emerald-700">ME in kcal/kg</span>
              </div>
            )}

            {showBdPicker && (
              <div className="p-2.5 rounded-sm bg-white border border-emerald-200 space-y-2 shadow-xs">
                <div className="flex items-center gap-2">
                  <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  <input
                    type="text"
                    value={bdSearchQuery}
                    onChange={(e) => setBdSearchQuery(e.target.value)}
                    placeholder="Search BLRI/BAU/DLS feed (e.g. Maize, Kura, Bhushi, Khoil, Napier, Straw)..."
                    className="w-full px-2 py-1 text-xs border border-slate-200 rounded-sm focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div className="max-h-44 overflow-y-auto divide-y divide-slate-100 border border-slate-100 rounded-sm">
                  {BD_FEED_DATABASE.filter((item) => {
                    if (!bdSearchQuery.trim()) return true;
                    const q = bdSearchQuery.trim().toLowerCase();
                    return (
                      item.name.toLowerCase().includes(q) ||
                      item.category.toLowerCase().includes(q) ||
                      item.aliases.some((a) => a.toLowerCase().includes(q))
                    );
                  }).map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyBdFeedPreset(preset, true)}
                      className="w-full text-left px-2.5 py-1.5 hover:bg-emerald-50 transition flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div>
                        <p className="font-semibold text-slate-800 text-xs">{preset.name}</p>
                        <p className="text-[10px] font-mono text-slate-500">
                          {preset.category} • {preset.source}
                        </p>
                      </div>
                      <div className="text-right font-mono text-[10px] text-slate-600 shrink-0">
                        <span>CP {preset.nutritionalValues.crudeProtein}%</span>
                        <span className="mx-1">•</span>
                        <span className="text-sky-700 font-semibold">
                          {preset.nutritionalValues.metabolizableEnergy} kcal
                        </span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Dry Matter */}
              <div>
                <label className="block text-slate-600 mb-1">Dry Matter (DM)</label>
                <div className="flex items-stretch">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={formData.nutritionalValues.dryMatter}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        nutritionalValues: { ...formData.nutritionalValues, dryMatter: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono rounded-r-none border-r-0"
                  />
                  <select
                    value={nutrientUnits.dryMatter}
                    onChange={(e) =>
                      setNutrientUnits({ ...nutrientUnits, dryMatter: e.target.value })
                    }
                    className="px-2 py-1.5 font-mono text-xs bg-slate-100 rounded-l-none shrink-0"
                  >
                    <option value="%">%</option>
                    <option value="g/kg">g/kg</option>
                    <option value="mg/kg">mg/kg</option>
                  </select>
                </div>
                {nutrientUnits.dryMatter !== '%' && (
                  <span className="text-[10px] font-mono text-emerald-700 block mt-0.5">
                    = {convertToPercent(formData.nutritionalValues.dryMatter, nutrientUnits.dryMatter)}%
                  </span>
                )}
              </div>

              {/* Crude Protein */}
              <div>
                <label className="block text-slate-600 mb-1">Crude Protein (CP)</label>
                <div className="flex items-stretch">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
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
                    className="w-full px-2.5 py-1.5 font-mono rounded-r-none border-r-0"
                  />
                  <select
                    value={nutrientUnits.crudeProtein}
                    onChange={(e) =>
                      setNutrientUnits({ ...nutrientUnits, crudeProtein: e.target.value })
                    }
                    className="px-2 py-1.5 font-mono text-xs bg-slate-100 rounded-l-none shrink-0"
                  >
                    <option value="%">%</option>
                    <option value="g/kg">g/kg</option>
                    <option value="mg/kg">mg/kg</option>
                  </select>
                </div>
                {nutrientUnits.crudeProtein !== '%' && (
                  <span className="text-[10px] font-mono text-emerald-700 block mt-0.5">
                    = {convertToPercent(formData.nutritionalValues.crudeProtein, nutrientUnits.crudeProtein)}%
                  </span>
                )}
              </div>

              {/* Energy (ME) */}
              <div>
                <label className="block text-slate-600 mb-1">Energy (ME)</label>
                <div className="flex items-stretch">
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
                    className="w-full px-2.5 py-1.5 font-mono rounded-r-none border-r-0"
                  />
                  <select
                    value={nutrientUnits.metabolizableEnergy}
                    onChange={(e) =>
                      setNutrientUnits({ ...nutrientUnits, metabolizableEnergy: e.target.value })
                    }
                    className="px-2 py-1.5 font-mono text-xs bg-slate-100 rounded-l-none shrink-0"
                  >
                    <option value="MJ/kg">MJ/kg</option>
                    <option value="kcal/kg">kcal/kg</option>
                    <option value="Mcal/kg">Mcal/kg</option>
                    <option value="%">% (TDN)</option>
                  </select>
                </div>
                {nutrientUnits.metabolizableEnergy !== 'MJ/kg' && (
                  <span className="text-[10px] font-mono text-sky-700 block mt-0.5">
                    = {convertToMJ(formData.nutritionalValues.metabolizableEnergy, nutrientUnits.metabolizableEnergy)} MJ/kg
                  </span>
                )}
              </div>

              {/* Crude Fiber */}
              <div>
                <label className="block text-slate-600 mb-1">Crude Fiber (CF)</label>
                <div className="flex items-stretch">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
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
                    className="w-full px-2.5 py-1.5 font-mono rounded-r-none border-r-0"
                  />
                  <select
                    value={nutrientUnits.crudeFiber}
                    onChange={(e) =>
                      setNutrientUnits({ ...nutrientUnits, crudeFiber: e.target.value })
                    }
                    className="px-2 py-1.5 font-mono text-xs bg-slate-100 rounded-l-none shrink-0"
                  >
                    <option value="%">%</option>
                    <option value="g/kg">g/kg</option>
                    <option value="mg/kg">mg/kg</option>
                  </select>
                </div>
                {nutrientUnits.crudeFiber !== '%' && (
                  <span className="text-[10px] font-mono text-emerald-700 block mt-0.5">
                    = {convertToPercent(formData.nutritionalValues.crudeFiber, nutrientUnits.crudeFiber)}%
                  </span>
                )}
              </div>

              {/* Calcium */}
              <div>
                <label className="block text-slate-600 mb-1">Calcium (Ca)</label>
                <div className="flex items-stretch">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.nutritionalValues.calcium}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        nutritionalValues: { ...formData.nutritionalValues, calcium: e.target.value },
                      })
                    }
                    className="w-full px-2.5 py-1.5 font-mono rounded-r-none border-r-0"
                  />
                  <select
                    value={nutrientUnits.calcium}
                    onChange={(e) =>
                      setNutrientUnits({ ...nutrientUnits, calcium: e.target.value })
                    }
                    className="px-2 py-1.5 font-mono text-xs bg-slate-100 rounded-l-none shrink-0"
                  >
                    <option value="%">%</option>
                    <option value="g/kg">g/kg</option>
                    <option value="mg/kg">mg/kg</option>
                  </select>
                </div>
                {nutrientUnits.calcium !== '%' && (
                  <span className="text-[10px] font-mono text-emerald-700 block mt-0.5">
                    = {convertToPercent(formData.nutritionalValues.calcium, nutrientUnits.calcium)}%
                  </span>
                )}
              </div>

              {/* Phosphorus */}
              <div>
                <label className="block text-slate-600 mb-1">Phosphorus (P)</label>
                <div className="flex items-stretch">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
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
                    className="w-full px-2.5 py-1.5 font-mono rounded-r-none border-r-0"
                  />
                  <select
                    value={nutrientUnits.phosphorus}
                    onChange={(e) =>
                      setNutrientUnits({ ...nutrientUnits, phosphorus: e.target.value })
                    }
                    className="px-2 py-1.5 font-mono text-xs bg-slate-100 rounded-l-none shrink-0"
                  >
                    <option value="%">%</option>
                    <option value="g/kg">g/kg</option>
                    <option value="mg/kg">mg/kg</option>
                  </select>
                </div>
                {nutrientUnits.phosphorus !== '%' && (
                  <span className="text-[10px] font-mono text-emerald-700 block mt-0.5">
                    = {convertToPercent(formData.nutritionalValues.phosphorus, nutrientUnits.phosphorus)}%
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Supplier</label>
              <input
                type="text"
                value={formData.supplier}
                onChange={(e) => setFormData({ ...formData, supplier: e.target.value })}
                placeholder="Mill or merchant name"
                className="w-full px-3 py-1.5"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Notes</label>
              <input
                type="text"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Quality or storage details"
                className="w-full px-3 py-1.5"
              />
            </div>
          </div>

          {!selectedItem && (
            <label className="flex items-start gap-2.5 p-2.5 rounded-sm bg-emerald-50/70 border border-emerald-200 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={Boolean(formData.recordExpense)}
                onChange={(e) => setFormData({ ...formData, recordExpense: e.target.checked })}
                className="mt-0.5 rounded-sm border-emerald-400 text-emerald-600 focus:ring-emerald-500"
              />
              <span className="text-[11px] text-emerald-950 leading-snug">
                <strong className="font-semibold block">
                  Auto-record feed purchase expense in Ledger &amp; deduct from Default Cashbox
                </strong>
                <span className="text-emerald-700 font-mono">
                  (Stock × Cost/Unit will be logged automatically as a Feed expense)
                </span>
              </span>
            </label>
          )}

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
          title={selectedItem.name}
          eyebrow="STOCK ADJUSTMENT"
          icon={ArrowUpDown}
          maxWidth="max-w-md"
        >
          <div className="mb-3.5 p-3 rounded-sm bg-slate-50 border border-slate-200 flex justify-between text-xs">
            <span className="text-slate-600 font-medium">Current Stock:</span>
            <span className="font-mono font-extrabold text-slate-900">
              {selectedItem.stockQuantity} {selectedItem.unit}
            </span>
          </div>

          <form onSubmit={handleStockAdjustment} className="space-y-3.5 text-xs">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Adjustment Action</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setAdjustData({ ...adjustData, action: 'add' })}
                  className={`py-2 px-3 rounded-sm font-semibold border text-center transition cursor-pointer ${
                    adjustData.action === 'add'
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  + Add Stock
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustData({ ...adjustData, action: 'deduct' })}
                  className={`py-2 px-3 rounded-sm font-semibold border text-center transition cursor-pointer ${
                    adjustData.action === 'deduct'
                      ? 'bg-rose-600 text-white border-rose-600'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  - Deduct Stock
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
                onChange={(e) => setAdjustData({ ...adjustData, amount: e.target.value })}
                placeholder="e.g. 50"
                className="w-full px-3 py-1.5 font-mono"
              />
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setIsAdjustModalOpen(false)}
                className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold border border-emerald-600 transition cursor-pointer"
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
