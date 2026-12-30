import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Plus,
  Search,
  Filter,
  Syringe,
  Milk,
  Egg,
  Edit2,
  Trash2,
  AlertCircle,
  Eye,
  Activity,
} from 'lucide-react';
import api from '../api/axios';
import Badge from '../components/Badge';
import Modal from '../components/Modal';
import { useFarm } from '../context/FarmContext';

const PANEL_TITLES = {
  cow: { title: 'Dairy & Cattle Panel', sub: 'Dedicated cow, calf, heifer & milk yield management' },
  poultry: { title: 'Poultry Flock Panel', sub: 'Dedicated broiler, layer, sonali batch, egg & mortality management' },
  goat: { title: 'Goat Farm Panel', sub: 'Dedicated doe, buck & kid growth, health & vaccine tracking' },
  sheep: { title: 'Sheep Farm Panel', sub: 'Dedicated sheep & lamb flock health & breeding management' },
  buffalo: { title: 'Buffalo Dairy Panel', sub: 'Dedicated buffalo milk yield, fat% & health management' },
};

export default function Animals() {
  const { speciesType } = useParams();
  const { activeFarm } = useFarm();
  const effectiveSpecies =
    speciesType ||
    (activeFarm?.farmType && activeFarm.farmType !== 'mixed' ? activeFarm.farmType : null);

  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState(effectiveSpecies || 'all');
  const [healthFilter, setHealthFilter] = useState('all');

  useEffect(() => {
    setSpeciesFilter(effectiveSpecies || 'all');
  }, [effectiveSpecies]);

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState(null);
  const [detailTab, setDetailTab] = useState('vaccination');

  const initialForm = {
    tagId: '',
    name: '',
    species: 'cow',
    trackingMode: 'individual',
    quantity: '1',
    mortalityCount: '0',
    breed: '',
    gender: 'female',
    ageMonths: '',
    ageUnit: 'months',
    weight: '',
    healthStatus: 'healthy',
    stage: 'milking',
    notes: '',
  };
  const [formData, setFormData] = useState(initialForm);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [vaccineForm, setVaccineForm] = useState({
    vaccineName: '',
    dateAdministered: new Date().toISOString().split('T')[0],
    nextDueDate: '',
    administeredBy: 'Veterinarian',
    notes: '',
  });

  const [milkForm, setMilkForm] = useState({
    date: new Date().toISOString().split('T')[0],
    morningYield: '',
    eveningYield: '',
    fatPercentage: '4.0',
    notes: '',
  });

  const [eggForm, setEggForm] = useState({
    date: new Date().toISOString().split('T')[0],
    eggsCollected: '',
    damagedEggs: '0',
    mortalityToday: '0',
    feedConsumedKg: '',
    notes: '',
  });

  const [editingVaccineId, setEditingVaccineId] = useState(null);
  const [editingMilkId, setEditingMilkId] = useState(null);
  const [editingEggId, setEditingEggId] = useState(null);

  const fetchAnimals = async () => {
    try {
      setLoading(true);
      const params = {};
      if (speciesFilter !== 'all') params.species = speciesFilter;
      if (healthFilter !== 'all') params.healthStatus = healthFilter;
      if (search) params.search = search;

      const res = await api.get('/animals', { params });
      if (res.data.success) {
        setAnimals(res.data.data);
      }
    } catch (err) {
      console.error('Error fetching animals:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAnimals();
  }, [speciesFilter, healthFilter]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchAnimals();
  };

  const handleSpeciesChange = (newSpecies) => {
    const isPoultry = newSpecies === 'poultry';
    setFormData((prev) => ({
      ...prev,
      species: newSpecies,
      trackingMode: isPoultry ? 'batch' : 'individual',
      quantity: isPoultry ? (prev.quantity && Number(prev.quantity) > 1 ? prev.quantity : '500') : '1',
      mortalityCount: isPoultry ? prev.mortalityCount || '0' : '0',
      ageUnit: isPoultry ? 'days' : 'months',
      gender: isPoultry ? 'mixed' : 'female',
      stage: isPoultry ? 'broiler' : 'milking',
    }));
  };

  const handleOpenAdd = (animal = null) => {
    if (animal) {
      setSelectedAnimal(animal);
      setFormData({
        tagId: animal.tagId,
        name: animal.name || '',
        species: animal.species,
        trackingMode: animal.trackingMode || (animal.species === 'poultry' ? 'batch' : 'individual'),
        quantity: String(animal.quantity || 1),
        mortalityCount: String(animal.mortalityCount || 0),
        breed: animal.breed || '',
        gender: animal.gender || 'female',
        ageMonths: animal.ageMonths,
        ageUnit: animal.ageUnit || (animal.species === 'poultry' ? 'days' : 'months'),
        weight: animal.weight,
        healthStatus: animal.healthStatus,
        stage: animal.stage || (animal.species === 'poultry' ? 'broiler' : 'milking'),
        notes: animal.notes || '',
      });
    } else {
      setSelectedAnimal(null);
      const sp = effectiveSpecies || 'cow';
      const isPoul = sp === 'poultry';
      setFormData({
        ...initialForm,
        species: sp,
        trackingMode: isPoul ? 'batch' : 'individual',
        gender: isPoul ? 'mixed' : 'female',
        ageUnit: isPoul ? 'days' : 'months',
        stage: isPoul ? 'broiler' : sp === 'goat' || sp === 'sheep' ? 'growing' : 'milking',
      });
    }
    setFormError('');
    setIsAddModalOpen(true);
  };

  const formatLiveAge = (animal) => {
    const unit = animal.ageUnit || (animal.species === 'poultry' ? 'days' : 'months');
    const val = animal.liveAge !== undefined ? animal.liveAge : Number(animal.ageMonths) || 0;
    const rem = Number(animal.liveAgeDaysRemainder) || 0;
    if (unit === 'days') return `${val} days`;
    if (unit === 'weeks') return rem > 0 ? `${val} wk ${rem} d` : `${val} weeks`;
    return rem > 0 ? `${val} mo ${rem} d` : `${val} mo`;
  };

  const handleSubmitAnimal = async (e) => {
    e.preventDefault();
    setFormError('');
    setSubmitting(true);
    try {
      if (selectedAnimal) {
        await api.put(`/animals/${selectedAnimal._id}`, formData);
      } else {
        await api.post('/animals', formData);
      }
      setIsAddModalOpen(false);
      fetchAnimals();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAnimal = async (id, tagId) => {
    if (window.confirm(`Are you sure you want to delete "${tagId}"?`)) {
      try {
        await api.delete(`/animals/${id}`);
        fetchAnimals();
      } catch (err) {
        alert(err.response?.data?.message || 'Failed to delete record');
      }
    }
  };

  const handleOpenDetail = (animal) => {
    setSelectedAnimal(animal);
    setDetailTab('vaccination');
    setEditingVaccineId(null);
    setEditingMilkId(null);
    setEditingEggId(null);
    setIsDetailModalOpen(true);
  };

  const resetVaccineForm = () => {
    setEditingVaccineId(null);
    setVaccineForm({
      vaccineName: '',
      dateAdministered: new Date().toISOString().split('T')[0],
      nextDueDate: '',
      administeredBy: 'Veterinarian',
      notes: '',
    });
  };

  const handleAddVaccine = async (e) => {
    e.preventDefault();
    if (!vaccineForm.vaccineName) return;
    try {
      const res = editingVaccineId
        ? await api.put(
            `/animals/${selectedAnimal._id}/vaccinations/${editingVaccineId}`,
            vaccineForm
          )
        : await api.post(`/animals/${selectedAnimal._id}/vaccinations`, vaccineForm);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        resetVaccineForm();
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save vaccine record');
    }
  };

  const handleEditVaccine = (vac) => {
    setEditingVaccineId(vac._id || vac.id);
    setVaccineForm({
      vaccineName: vac.vaccineName || '',
      dateAdministered: vac.dateAdministered
        ? new Date(vac.dateAdministered).toISOString().split('T')[0]
        : '',
      nextDueDate: vac.nextDueDate
        ? new Date(vac.nextDueDate).toISOString().split('T')[0]
        : '',
      administeredBy: vac.administeredBy || 'Veterinarian',
      notes: vac.notes || '',
    });
  };

  const handleDeleteVaccine = async (recordId, name) => {
    if (!window.confirm(`Delete vaccination record "${name}"?`)) return;
    try {
      const res = await api.delete(`/animals/${selectedAnimal._id}/vaccinations/${recordId}`);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        if (editingVaccineId === recordId) resetVaccineForm();
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete vaccine record');
    }
  };

  const resetMilkForm = () => {
    setEditingMilkId(null);
    setMilkForm({
      date: new Date().toISOString().split('T')[0],
      morningYield: '',
      eveningYield: '',
      fatPercentage: '4.0',
      notes: '',
    });
  };

  const handleAddMilk = async (e) => {
    e.preventDefault();
    try {
      const res = editingMilkId
        ? await api.put(`/animals/${selectedAnimal._id}/milk/${editingMilkId}`, milkForm)
        : await api.post(`/animals/${selectedAnimal._id}/milk`, milkForm);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        resetMilkForm();
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save milk yield');
    }
  };

  const handleEditMilk = (rec) => {
    setEditingMilkId(rec._id || rec.id);
    setMilkForm({
      date: rec.date ? new Date(rec.date).toISOString().split('T')[0] : '',
      morningYield: String(rec.morningYield ?? ''),
      eveningYield: String(rec.eveningYield ?? ''),
      fatPercentage: String(rec.fatPercentage ?? '4.0'),
      notes: rec.notes || '',
    });
  };

  const handleDeleteMilk = async (recordId) => {
    if (!window.confirm('Delete this milk record?')) return;
    try {
      const res = await api.delete(`/animals/${selectedAnimal._id}/milk/${recordId}`);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        if (editingMilkId === recordId) resetMilkForm();
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete milk record');
    }
  };

  const resetEggForm = () => {
    setEditingEggId(null);
    setEggForm({
      date: new Date().toISOString().split('T')[0],
      eggsCollected: '',
      damagedEggs: '0',
      mortalityToday: '0',
      feedConsumedKg: '',
      notes: '',
    });
  };

  const handleAddEgg = async (e) => {
    e.preventDefault();
    try {
      const res = editingEggId
        ? await api.put(`/animals/${selectedAnimal._id}/eggs/${editingEggId}`, eggForm)
        : await api.post(`/animals/${selectedAnimal._id}/eggs`, eggForm);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        resetEggForm();
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save flock record');
    }
  };

  const handleEditEgg = (rec) => {
    setEditingEggId(rec._id || rec.id);
    setEggForm({
      date: rec.date ? new Date(rec.date).toISOString().split('T')[0] : '',
      eggsCollected: String(rec.eggsCollected ?? ''),
      damagedEggs: String(rec.damagedEggs ?? '0'),
      mortalityToday: String(rec.mortalityToday ?? '0'),
      feedConsumedKg: String(rec.feedConsumedKg ?? ''),
      notes: rec.notes || '',
    });
  };

  const handleDeleteEgg = async (recordId) => {
    if (!window.confirm('Delete this daily flock log?')) return;
    try {
      const res = await api.delete(`/animals/${selectedAnimal._id}/eggs/${recordId}`);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        if (editingEggId === recordId) resetEggForm();
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete flock record');
    }
  };

  const isPoultryForm = formData.species === 'poultry';
  const panelMeta = effectiveSpecies ? PANEL_TITLES[effectiveSpecies] : null;

  return (
    <div className="space-y-4">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>{panelMeta ? panelMeta.title : 'Livestock & Poultry Registry'}</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              {animals.length} ENTRIES
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            {panelMeta
              ? panelMeta.sub
              : 'Track individual cattle/goats or batch poultry flocks, vaccinations, milk & egg yields'}
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>
            {effectiveSpecies === 'poultry'
              ? 'Register Poultry Batch'
              : effectiveSpecies
              ? `Register ${effectiveSpecies.charAt(0).toUpperCase() + effectiveSpecies.slice(1)}`
              : 'Register Animal / Batch'}
          </span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3 rounded-sm border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Tag / Batch ID, Name, Breed..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-sm bg-white"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-[11px] uppercase font-mono">Species:</span>
            {effectiveSpecies ? (
              <span className="px-2.5 py-1 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-800 font-mono font-bold text-xs uppercase">
                {effectiveSpecies}
              </span>
            ) : (
              <select
                value={speciesFilter}
                onChange={(e) => setSpeciesFilter(e.target.value)}
                className="border border-slate-200 rounded-sm px-2.5 py-1 text-xs bg-white"
              >
                <option value="all">All Species</option>
                <option value="cow">Cow / Cattle</option>
                <option value="goat">Goat</option>
                <option value="buffalo">Buffalo</option>
                <option value="sheep">Sheep</option>
                <option value="poultry">Poultry (Batch)</option>
              </select>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-semibold text-[11px] uppercase font-mono">Status:</span>
            <select
              value={healthFilter}
              onChange={(e) => setHealthFilter(e.target.value)}
              className="border border-slate-200 rounded-sm px-2.5 py-1 text-xs bg-white"
            >
              <option value="all">All Statuses</option>
              <option value="lactating">Lactating</option>
              <option value="healthy">Healthy</option>
              <option value="pregnant">Pregnant</option>
              <option value="sick">Sick</option>
              <option value="under_treatment">Under Treatment</option>
              <option value="quarantined">Quarantined</option>
            </select>
          </div>
        </div>
      </div>

      {/* Dense Enterprise Livestock Table */}
      <div className="bg-white rounded-sm border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 uppercase font-semibold text-[11px] tracking-wider">
              <tr>
                <th className="py-2.5 px-3 text-center w-12">#</th>
                <th className="py-2.5 px-3">Tag / Batch ID</th>
                <th className="py-2.5 px-3">Species / Breed</th>
                <th className="py-2.5 px-3">Count &amp; Age</th>
                <th className="py-2.5 px-3 text-right">Weight</th>
                <th className="py-2.5 px-3 text-center">Health Status</th>
                <th className="py-2.5 px-3 text-right">Daily Output</th>
                <th className="py-2.5 px-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 font-mono">
                    LOADING LIVESTOCK RECORDS...
                  </td>
                </tr>
              ) : animals.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500">
                    No livestock or poultry batches found. Click &quot;Register Animal / Batch&quot; to add one.
                  </td>
                </tr>
              ) : (
                animals.map((animal, idx) => {
                  const isBatch = animal.trackingMode === 'batch' || animal.species === 'poultry';
                  const liveCount = Math.max(0, (animal.quantity || 1) - (animal.mortalityCount || 0));
                  const latestMilk = animal.milkProduction?.[0];
                  const latestEgg = animal.eggProduction?.[0];
                  return (
                    <tr
                      key={animal._id}
                      className="hover:bg-slate-50/80 transition duration-150"
                    >
                      <td className="py-2.5 px-3 text-center">
                        <span className="inline-flex items-center justify-center min-w-[26px] px-1.5 py-0.5 rounded-sm bg-slate-100 border border-slate-200 font-mono font-bold text-slate-700 text-[11px]">
                          {idx + 1}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-slate-900 flex items-center gap-1.5">
                          <span>{animal.tagId}</span>
                          {isBatch && (
                            <span className="text-[9px] font-mono px-1 py-0.2 rounded-sm bg-amber-50 text-amber-800 border border-amber-200">
                              BATCH
                            </span>
                          )}
                        </div>
                        {animal.name && (
                          <div className="text-slate-600 text-[11px]">{animal.name}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="mb-0.5">
                          <Badge type="species" value={animal.species} />
                        </div>
                        <div className="text-slate-500 text-[11px]">{animal.breed}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        {isBatch ? (
                          <div>
                            <span className="font-mono font-bold text-slate-900">
                              {liveCount.toLocaleString()} / {(animal.quantity || 1).toLocaleString()} birds
                            </span>
                            <div className="text-slate-600 font-mono text-[11px] flex items-center gap-1">
                              <span>{formatLiveAge(animal)}</span>
                              {animal.elapsedDays > 0 && (
                                <span className="text-[9px] px-1 rounded-xs bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  +{animal.elapsedDays}d
                                </span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <span className="capitalize font-medium text-slate-800">
                              {animal.gender}
                            </span>
                            <div className="text-slate-600 font-mono text-[11px] flex items-center gap-1">
                              <span>{formatLiveAge(animal)}</span>
                              {animal.elapsedDays > 0 && (
                                <span className="text-[9px] px-1 rounded-xs bg-emerald-50 text-emerald-700 border border-emerald-200">
                                  +{animal.elapsedDays}d
                                </span>
                              )}
                            </div>
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {animal.weight} kg{isBatch ? '/bird' : ''}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge type="health" value={animal.healthStatus} />
                        <span className="block text-[10px] font-mono text-slate-500 uppercase mt-0.5">
                          {animal.stage}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {isBatch ? (
                          latestEgg ? (
                            <div>
                              <span className="font-mono font-bold text-amber-700">
                                {latestEgg.eggsCollected} eggs
                              </span>
                              <span className="block text-[10px] font-mono text-slate-500">
                                Feed: {latestEgg.feedConsumedKg} kg
                              </span>
                            </div>
                          ) : (
                            <span className="text-slate-400 font-mono text-[11px]">—</span>
                          )
                        ) : latestMilk ? (
                          <div>
                            <span className="font-mono font-bold text-sky-700">
                              {latestMilk.totalYield} L/d
                            </span>
                            <span className="block text-[10px] font-mono text-slate-500">
                              M:{latestMilk.morningYield} E:{latestMilk.eveningYield}
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-400 font-mono text-[11px]">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            onClick={() => handleOpenDetail(animal)}
                            title={isBatch ? 'View Flock, Vaccine & Egg Logs' : 'View Health & Milk Logs'}
                            className="p-1.5 rounded-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenAdd(animal)}
                            title="Edit Entry"
                            className="p-1.5 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteAnimal(animal._id, animal.tagId)}
                            title="Delete Entry"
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

      {/* Add / Edit Modal — Step 1: Select Species, Fields Adapt Dynamically */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={
          selectedAnimal
            ? `Edit ${isPoultryForm ? 'Poultry Batch' : 'Animal'}`
            : `Register ${isPoultryForm ? 'Poultry Batch / Flock' : 'Livestock Animal'}`
        }
        eyebrow={isPoultryForm ? 'BATCH / FLOCK MODE' : 'INDIVIDUAL ANIMAL MODE'}
        icon={Activity}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitAnimal} className="space-y-3.5 text-xs">
          {/* STEP 1: SPECIES SELECTOR FIRST */}
          {effectiveSpecies ? (
            <div className="p-2.5 rounded-sm bg-emerald-50/70 border border-emerald-200 flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold uppercase text-emerald-900">
                Farm Animal Type: {effectiveSpecies.toUpperCase()}
                {effectiveSpecies === 'poultry' ? ' (Batch Mode)' : ' (Individual Mode)'}
              </span>
              <span className="text-[10px] font-mono text-emerald-700 bg-white px-2 py-0.5 rounded-sm border border-emerald-200">
                {activeFarm?.name || 'Active Farm'}
              </span>
            </div>
          ) : (
            <div className="p-3 rounded-sm bg-slate-50 border border-slate-200">
              <label className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-600 mb-2">
                1. Select Species (Form fields adapt automatically) *
              </label>
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                {[
                  { id: 'cow', label: 'Cow' },
                  { id: 'buffalo', label: 'Buffalo' },
                  { id: 'goat', label: 'Goat' },
                  { id: 'sheep', label: 'Sheep' },
                  { id: 'poultry', label: 'Poultry (Batch)' },
                ].map((sp) => {
                  const active = formData.species === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => handleSpeciesChange(sp.id)}
                      className={`py-1.5 px-2 rounded-sm font-semibold text-xs border transition cursor-pointer ${
                        active
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-slate-400'
                      }`}
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {isPoultryForm ? (
            /* ================= POULTRY BATCH FIELDS ================= */
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Batch / Shed ID *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.tagId}
                    onChange={(e) => setFormData({ ...formData, tagId: e.target.value })}
                    placeholder="e.g. FLOCK-B1"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Shed / Batch Name
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Broiler Shed 1"
                    className="w-full px-3 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Poultry Type *
                  </label>
                  <select
                    value={formData.stage}
                    onChange={(e) => setFormData({ ...formData, stage: e.target.value })}
                    className="w-full px-3 py-1.5"
                  >
                    <option value="broiler">Broiler (Meat)</option>
                    <option value="layer">Layer (Eggs)</option>
                    <option value="sonali">Sonali / Desi</option>
                    <option value="duck">Duck</option>
                    <option value="quail">Quail</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Strain / Breed
                  </label>
                  <input
                    type="text"
                    value={formData.breed}
                    onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
                    placeholder="e.g. Cobb 500 / Lohmann"
                    className="w-full px-3 py-1.5"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Health Status *
                  </label>
                  <select
                    value={formData.healthStatus}
                    onChange={(e) => setFormData({ ...formData, healthStatus: e.target.value })}
                    className="w-full px-3 py-1.5"
                  >
                    <option value="healthy">Healthy</option>
                    <option value="under_treatment">Under Treatment</option>
                    <option value="quarantined">Quarantined</option>
                    <option value="sick">Sick / Outbreak</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Total Birds (Qty) *
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: e.target.value })}
                    placeholder="1000"
                    className="w-full px-3 py-1.5 font-mono font-bold"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Mortality Count
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={formData.mortalityCount}
                    onChange={(e) => setFormData({ ...formData, mortalityCount: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Age (Days) *
                  </label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formData.ageMonths}
                    onChange={(e) => setFormData({ ...formData, ageMonths: e.target.value })}
                    placeholder="21"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Avg Weight (kg/bird) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min="0"
                    value={formData.weight}
                    onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                    placeholder="1.45"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>
              </div>
            </>
          ) : (
            /* ================= INDIVIDUAL LIVESTOCK FIELDS ================= */
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Tag ID * (Ear Tag / Identifier)
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.tagId}
                    onChange={(e) => setFormData({ ...formData, tagId: e.target.value })}
                    placeholder="e.g. COW-106"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    Friendly Name (Optional)
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    placeholder="e.g. Sundori"
                    className="w-full px-3 py-1.5"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Breed</label>
                  <input
                    type="text"
                    value={formData.breed}
                    onChange={(e) => setFormData({ ...formData, breed: e.target.value })}
                    placeholder="e.g. Holstein Friesian"
                    className="w-full px-3 py-1.5"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Gender</label>
                  <select
                    value={formData.gender}
                    onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                    className="w-full px-3 py-1.5"
                  >
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Age (Months) *</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={formData.ageMonths}
                    onChange={(e) => setFormData({ ...formData, ageMonths: e.target.value })}
                    placeholder="36"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Weight (kg) *</label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    min="0"
                    value={formData.weight}
                    onChange={(e) => setFormData({ ...formData, weight: e.target.value })}
                    placeholder="450"
                    className="w-full px-3 py-1.5 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Health Status *</label>
                  <select
                    value={formData.healthStatus}
                    onChange={(e) => setFormData({ ...formData, healthStatus: e.target.value })}
                    className="w-full px-3 py-1.5"
                  >
                    <option value="healthy">Healthy</option>
                    <option value="lactating">Lactating</option>
                    <option value="pregnant">Pregnant</option>
                    <option value="sick">Sick</option>
                    <option value="under_treatment">Under Treatment</option>
                    <option value="quarantined">Quarantined</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">Stage</label>
                  <select
                    value={formData.stage}
                    onChange={(e) => setFormData({ ...formData, stage: e.target.value })}
                    className="w-full px-3 py-1.5"
                  >
                    <option value="milking">Milking</option>
                    <option value="dry">Dry</option>
                    <option value="heifer">Heifer</option>
                    <option value="calf">Calf</option>
                    <option value="bull">Bull / Sire</option>
                  </select>
                </div>
              </div>
            </>
          )}

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Veterinary &amp; Farm Notes
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder={
                isPoultryForm
                  ? 'Hatchery source, brooding temperature, feed schedule...'
                  : 'Sire info, breeding dates, special dietary needs...'
              }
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
              {submitting
                ? 'Saving...'
                : selectedAnimal
                ? 'Update Record'
                : isPoultryForm
                ? 'Register Poultry Batch'
                : 'Register Animal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      {selectedAnimal && (
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={`${selectedAnimal.tagId} ${selectedAnimal.name ? `— ${selectedAnimal.name}` : ''}`}
          eyebrow={selectedAnimal.species === 'poultry' ? 'POULTRY FLOCK PROFILE' : 'ANIMAL PROFILE'}
          icon={Activity}
          maxWidth="max-w-3xl"
        >
          {(() => {
            const isBatch =
              selectedAnimal.trackingMode === 'batch' || selectedAnimal.species === 'poultry';
            const liveCount = Math.max(
              0,
              (selectedAnimal.quantity || 1) - (selectedAnimal.mortalityCount || 0)
            );
            return (
              <>
                <div className="p-3 rounded-sm bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
                  <div className="space-y-1">
                    <span className="font-bold text-sm text-slate-900">
                      {selectedAnimal.breed || selectedAnimal.species}
                    </span>
                    <div className="flex items-center gap-2">
                      <Badge type="species" value={selectedAnimal.species} />
                      <Badge type="health" value={selectedAnimal.healthStatus} />
                      <span className="text-slate-600 font-mono text-[11px] capitalize">
                        {isBatch
                          ? `${selectedAnimal.ageMonths} ${selectedAnimal.ageUnit || 'days'} • ${selectedAnimal.stage}`
                          : `${selectedAnimal.gender} • ${selectedAnimal.ageMonths} ${selectedAnimal.ageUnit || 'mo'}`}
                      </span>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] font-mono uppercase text-slate-500 block">
                      {isBatch ? 'Live Birds / Avg Wt' : 'Weight'}
                    </span>
                    <span className="text-lg font-mono font-black text-slate-900">
                      {isBatch
                        ? `${liveCount.toLocaleString()} birds • ${selectedAnimal.weight} kg`
                        : `${selectedAnimal.weight} kg`}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1 mt-4 bg-slate-100 p-0.5 rounded-sm border border-slate-200 w-fit text-xs">
                  <button
                    onClick={() => setDetailTab('vaccination')}
                    className={`px-3 py-1.5 rounded-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                      detailTab === 'vaccination'
                        ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Syringe className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Vaccinations ({selectedAnimal.vaccinationHistory?.length || 0})</span>
                  </button>
                  {isBatch ? (
                    <button
                      onClick={() => setDetailTab('production')}
                      className={`px-3 py-1.5 rounded-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                        detailTab === 'production'
                          ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Egg className="w-3.5 h-3.5 text-amber-600" />
                      <span>Egg &amp; Mortality ({selectedAnimal.eggProduction?.length || 0})</span>
                    </button>
                  ) : (
                    <button
                      onClick={() => setDetailTab('production')}
                      className={`px-3 py-1.5 rounded-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                        detailTab === 'production'
                          ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Milk className="w-3.5 h-3.5 text-sky-600" />
                      <span>Milk Records ({selectedAnimal.milkProduction?.length || 0})</span>
                    </button>
                  )}
                </div>

                {detailTab === 'vaccination' && (
                  <div className="mt-4 space-y-4">
                    <form
                      onSubmit={handleAddVaccine}
                      className="p-3.5 rounded-sm bg-emerald-50/50 border border-emerald-200 text-xs space-y-3"
                    >
                      <div className="font-bold text-slate-900 flex items-center gap-1.5 uppercase font-mono text-[11px]">
                        <Syringe className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Administer / Log Vaccination</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <label className="block text-slate-600 mb-1">Vaccine Name *</label>
                          <input
                            type="text"
                            required
                            placeholder={isBatch ? 'e.g. Ranikhet, Gumboro' : 'e.g. FMD, Anthrax'}
                            value={vaccineForm.vaccineName}
                            onChange={(e) =>
                              setVaccineForm({ ...vaccineForm, vaccineName: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Administered Date</label>
                          <input
                            type="date"
                            value={vaccineForm.dateAdministered}
                            onChange={(e) =>
                              setVaccineForm({ ...vaccineForm, dateAdministered: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Next Due Date</label>
                          <input
                            type="date"
                            value={vaccineForm.nextDueDate}
                            onChange={(e) =>
                              setVaccineForm({ ...vaccineForm, nextDueDate: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 font-mono"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        {editingVaccineId && (
                          <button
                            type="button"
                            onClick={resetVaccineForm}
                            className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 rounded-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 bg-emerald-600 text-white rounded-sm font-semibold hover:bg-emerald-700 border border-emerald-600 transition cursor-pointer"
                        >
                          {editingVaccineId ? 'Update Vaccine Record' : 'Save Vaccine Record'}
                        </button>
                      </div>
                    </form>

                    <div className="space-y-2">
                      <h4 className="font-mono font-bold text-slate-600 uppercase text-[11px]">
                        Vaccination Timeline
                      </h4>
                      {selectedAnimal.vaccinationHistory?.length === 0 ? (
                        <p className="text-slate-500 text-xs">No vaccinations registered yet.</p>
                      ) : (
                        selectedAnimal.vaccinationHistory.map((vac, idx) => (
                          <div
                            key={vac._id || vac.id || idx}
                            className="p-2.5 rounded-sm border border-slate-200 bg-white flex items-center justify-between gap-2 text-xs"
                          >
                            <div>
                              <p className="font-bold text-slate-900">{vac.vaccineName}</p>
                              <p className="text-slate-500 font-mono text-[11px]">
                                {new Date(vac.dateAdministered).toLocaleDateString()}
                                {vac.administeredBy && ` • ${vac.administeredBy}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              {vac.nextDueDate ? (
                                <span className="font-mono font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-sm border border-amber-200 text-[10px]">
                                  DUE: {new Date(vac.nextDueDate).toLocaleDateString()}
                                </span>
                              ) : (
                                <span className="font-mono text-slate-400 text-[10px]">
                                  NO BOOSTER
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => handleEditVaccine(vac)}
                                className="p-1 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition cursor-pointer"
                                title="Edit Vaccine Record"
                              >
                                <Edit2 className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteVaccine(vac._id || vac.id, vac.vaccineName)
                                }
                                className="p-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                                title="Delete Vaccine Record"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}

                {detailTab === 'production' && !isBatch && (
                  <div className="mt-4 space-y-4">
                    <form
                      onSubmit={handleAddMilk}
                      className="p-3.5 rounded-sm bg-sky-50/50 border border-sky-200 text-xs space-y-3"
                    >
                      <div className="font-bold text-slate-900 flex items-center gap-1.5 uppercase font-mono text-[11px]">
                        <Milk className="w-3.5 h-3.5 text-sky-600" />
                        <span>Log Daily Milk Yield</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div>
                          <label className="block text-slate-600 mb-1">Date</label>
                          <input
                            type="date"
                            value={milkForm.date}
                            onChange={(e) => setMilkForm({ ...milkForm, date: e.target.value })}
                            className="w-full px-2.5 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Morning (L)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            required
                            placeholder="8.5"
                            value={milkForm.morningYield}
                            onChange={(e) =>
                              setMilkForm({ ...milkForm, morningYield: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Evening (L)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            required
                            placeholder="6.5"
                            value={milkForm.eveningYield}
                            onChange={(e) =>
                              setMilkForm({ ...milkForm, eveningYield: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Fat %</label>
                          <input
                            type="number"
                            step="0.1"
                            value={milkForm.fatPercentage}
                            onChange={(e) =>
                              setMilkForm({ ...milkForm, fatPercentage: e.target.value })
                            }
                            className="w-full px-2.5 py-1.5 font-mono"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        {editingMilkId && (
                          <button
                            type="button"
                            onClick={resetMilkForm}
                            className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 rounded-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 bg-sky-600 text-white rounded-sm font-semibold hover:bg-sky-700 border border-sky-600 transition cursor-pointer"
                        >
                          {editingMilkId ? 'Update Milk Entry' : 'Log Milk Entry'}
                        </button>
                      </div>
                    </form>

                    <div className="overflow-x-auto border border-slate-200 rounded-sm">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[11px]">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2 text-right">Morning</th>
                            <th className="px-3 py-2 text-right">Evening</th>
                            <th className="px-3 py-2 text-right">Total</th>
                            <th className="px-3 py-2 text-right">Fat %</th>
                            <th className="px-3 py-2 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedAnimal.milkProduction?.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                                No milk records logged yet.
                              </td>
                            </tr>
                          ) : (
                            selectedAnimal.milkProduction.map((rec, i) => (
                              <tr key={rec._id || rec.id || i} className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-mono font-medium">
                                  {new Date(rec.date).toLocaleDateString()}
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-slate-600">
                                  {rec.morningYield} L
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-slate-600">
                                  {rec.eveningYield} L
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-bold text-sky-700">
                                  {rec.totalYield} L
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-slate-600">
                                  {rec.fatPercentage}%
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleEditMilk(rec)}
                                      className="p-1 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition cursor-pointer"
                                      title="Edit Milk Entry"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteMilk(rec._id || rec.id)}
                                      className="p-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                                      title="Delete Milk Entry"
                                    >
                                      <Trash2 className="w-3 h-3" />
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
                )}

                {detailTab === 'production' && isBatch && (
                  <div className="mt-4 space-y-4">
                    <form
                      onSubmit={handleAddEgg}
                      className="p-3.5 rounded-sm bg-amber-50/50 border border-amber-200 text-xs space-y-3"
                    >
                      <div className="font-bold text-slate-900 flex items-center gap-1.5 uppercase font-mono text-[11px]">
                        <Egg className="w-3.5 h-3.5 text-amber-600" />
                        <span>Log Daily Flock Egg, Feed &amp; Mortality</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                        <div>
                          <label className="block text-slate-600 mb-1">Date</label>
                          <input
                            type="date"
                            value={eggForm.date}
                            onChange={(e) => setEggForm({ ...eggForm, date: e.target.value })}
                            className="w-full px-2 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Eggs Collected</label>
                          <input
                            type="number"
                            min="0"
                            placeholder="0"
                            value={eggForm.eggsCollected}
                            onChange={(e) =>
                              setEggForm({ ...eggForm, eggsCollected: e.target.value })
                            }
                            className="w-full px-2 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Damaged</label>
                          <input
                            type="number"
                            min="0"
                            value={eggForm.damagedEggs}
                            onChange={(e) =>
                              setEggForm({ ...eggForm, damagedEggs: e.target.value })
                            }
                            className="w-full px-2 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Mortality Today</label>
                          <input
                            type="number"
                            min="0"
                            value={eggForm.mortalityToday}
                            onChange={(e) =>
                              setEggForm({ ...eggForm, mortalityToday: e.target.value })
                            }
                            className="w-full px-2 py-1.5 font-mono"
                          />
                        </div>
                        <div>
                          <label className="block text-slate-600 mb-1">Feed Used (kg)</label>
                          <input
                            type="number"
                            step="0.1"
                            min="0"
                            placeholder="45"
                            value={eggForm.feedConsumedKg}
                            onChange={(e) =>
                              setEggForm({ ...eggForm, feedConsumedKg: e.target.value })
                            }
                            className="w-full px-2 py-1.5 font-mono"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        {editingEggId && (
                          <button
                            type="button"
                            onClick={resetEggForm}
                            className="px-3 py-1.5 border border-slate-300 bg-white text-slate-700 rounded-sm font-semibold hover:bg-slate-50 transition cursor-pointer"
                          >
                            Cancel
                          </button>
                        )}
                        <button
                          type="submit"
                          className="px-3.5 py-1.5 bg-amber-600 text-white rounded-sm font-semibold hover:bg-amber-700 border border-amber-600 transition cursor-pointer"
                        >
                          {editingEggId ? 'Update Daily Flock Log' : 'Save Daily Flock Log'}
                        </button>
                      </div>
                    </form>

                    <div className="overflow-x-auto border border-slate-200 rounded-sm">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-200 uppercase text-[11px]">
                          <tr>
                            <th className="px-3 py-2">Date</th>
                            <th className="px-3 py-2 text-right">Eggs</th>
                            <th className="px-3 py-2 text-right">Damaged</th>
                            <th className="px-3 py-2 text-right">Mortality</th>
                            <th className="px-3 py-2 text-right">Feed (kg)</th>
                            <th className="px-3 py-2 text-center">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedAnimal.eggProduction?.length === 0 ? (
                            <tr>
                              <td colSpan={6} className="px-3 py-4 text-center text-slate-500">
                                No daily flock records logged yet.
                              </td>
                            </tr>
                          ) : (
                            selectedAnimal.eggProduction.map((rec, i) => (
                              <tr key={rec._id || rec.id || i} className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-mono font-medium">
                                  {new Date(rec.date).toLocaleDateString()}
                                </td>
                                <td className="px-3 py-2 text-right font-mono font-bold text-amber-700">
                                  {rec.eggsCollected}
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-slate-600">
                                  {rec.damagedEggs}
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-rose-600">
                                  {rec.mortalityToday}
                                </td>
                                <td className="px-3 py-2 text-right font-mono text-slate-700">
                                  {rec.feedConsumedKg} kg
                                </td>
                                <td className="px-3 py-2 text-center">
                                  <div className="inline-flex items-center gap-1">
                                    <button
                                      type="button"
                                      onClick={() => handleEditEgg(rec)}
                                      className="p-1 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 transition cursor-pointer"
                                      title="Edit Flock Log"
                                    >
                                      <Edit2 className="w-3 h-3" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteEgg(rec._id || rec.id)}
                                      className="p-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                                      title="Delete Flock Log"
                                    >
                                      <Trash2 className="w-3 h-3" />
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
                )}
              </>
            );
          })()}
        </Modal>
      )}
    </div>
  );
}
