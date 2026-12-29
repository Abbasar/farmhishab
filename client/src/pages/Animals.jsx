import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Filter,
  Syringe,
  Milk,
  Edit2,
  Trash2,
  AlertCircle,
  Eye,
  Activity,
} from 'lucide-react';
import api from '../api/axios';
import Badge from '../components/Badge';
import Modal from '../components/Modal';

export default function Animals() {
  const [animals, setAnimals] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState('all');
  const [healthFilter, setHealthFilter] = useState('all');

  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState(null);
  const [detailTab, setDetailTab] = useState('vaccination');

  const initialForm = {
    tagId: '',
    name: '',
    species: 'cow',
    breed: '',
    gender: 'female',
    ageMonths: '',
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

  const handleOpenAdd = (animal = null) => {
    if (animal) {
      setSelectedAnimal(animal);
      setFormData({
        tagId: animal.tagId,
        name: animal.name || '',
        species: animal.species,
        breed: animal.breed || '',
        gender: animal.gender,
        ageMonths: animal.ageMonths,
        weight: animal.weight,
        healthStatus: animal.healthStatus,
        stage: animal.stage || 'milking',
        notes: animal.notes || '',
      });
    } else {
      setSelectedAnimal(null);
      setFormData(initialForm);
    }
    setFormError('');
    setIsAddModalOpen(true);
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
      setFormError(err.response?.data?.message || 'Failed to save animal record');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteAnimal = async (id, tagId) => {
    if (window.confirm(`Are you sure you want to delete animal with Tag ID "${tagId}"?`)) {
      try {
        await api.delete(`/animals/${id}`);
        fetchAnimals();
      } catch (err) {
        alert(err.response?.data?.message || 'Failed to delete animal');
      }
    }
  };

  const handleOpenDetail = (animal) => {
    setSelectedAnimal(animal);
    setIsDetailModalOpen(true);
  };

  const handleAddVaccine = async (e) => {
    e.preventDefault();
    if (!vaccineForm.vaccineName) return;
    try {
      const res = await api.post(`/animals/${selectedAnimal._id}/vaccinations`, vaccineForm);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        setVaccineForm({
          vaccineName: '',
          dateAdministered: new Date().toISOString().split('T')[0],
          nextDueDate: '',
          administeredBy: 'Veterinarian',
          notes: '',
        });
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to record vaccine');
    }
  };

  const handleAddMilk = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post(`/animals/${selectedAnimal._id}/milk`, milkForm);
      if (res.data.success) {
        setSelectedAnimal(res.data.data);
        setMilkForm({
          date: new Date().toISOString().split('T')[0],
          morningYield: '',
          eveningYield: '',
          fatPercentage: '4.0',
          notes: '',
        });
        fetchAnimals();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to log milk yield');
    }
  };

  return (
    <div className="space-y-4">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Livestock Animal Registry</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              {animals.length} HEADS
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Manage cattle, goats, vaccination schedules, and daily milk yields
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Register New Animal</span>
        </button>
      </div>

      {/* Filter & Search Bar */}
      <div className="bg-white p-3 rounded-sm border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3">
        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Tag ID, Name, Breed..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-sm bg-white"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="font-semibold text-[11px] uppercase font-mono">Species:</span>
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
            </select>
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
                <th className="py-2.5 px-3">Tag ID &amp; Name</th>
                <th className="py-2.5 px-3">Species / Breed</th>
                <th className="py-2.5 px-3">Gender &amp; Age</th>
                <th className="py-2.5 px-3 text-right">Weight</th>
                <th className="py-2.5 px-3 text-center">Health Status</th>
                <th className="py-2.5 px-3 text-right">Daily Milk</th>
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
                    No livestock records found. Click &quot;Register New Animal&quot; to add one.
                  </td>
                </tr>
              ) : (
                animals.map((animal, idx) => {
                  const latestMilk = animal.milkProduction?.[0];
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
                        <div className="font-mono font-bold text-slate-900">
                          {animal.tagId}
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
                        <span className="capitalize font-medium text-slate-800">
                          {animal.gender}
                        </span>
                        <div className="text-slate-500 font-mono text-[11px]">
                          {animal.ageMonths} mo
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900">
                        {animal.weight} kg
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <Badge type="health" value={animal.healthStatus} />
                        <span className="block text-[10px] font-mono text-slate-500 uppercase mt-0.5">
                          {animal.stage}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {latestMilk ? (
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
                            title="View Health & Milk Logs"
                            className="p-1.5 rounded-sm bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 transition cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleOpenAdd(animal)}
                            title="Edit Animal"
                            className="p-1.5 rounded-sm bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 transition cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteAnimal(animal._id, animal.tagId)}
                            title="Delete Animal"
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

      {/* Add / Edit Animal Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={selectedAnimal ? 'Edit Animal Details' : 'Register New Livestock'}
        eyebrow="LIVESTOCK"
        icon={Activity}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-sm bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitAnimal} className="space-y-3.5 text-xs">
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

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Species *</label>
              <select
                value={formData.species}
                onChange={(e) => setFormData({ ...formData, species: e.target.value })}
                className="w-full px-3 py-1.5"
              >
                <option value="cow">Cow / Cattle</option>
                <option value="goat">Goat</option>
                <option value="buffalo">Buffalo</option>
                <option value="sheep">Sheep</option>
                <option value="poultry">Poultry</option>
              </select>
            </div>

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

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Veterinary &amp; Farm Notes
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              placeholder="Sire info, breeding dates, special dietary needs..."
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
              {submitting ? 'Saving...' : selectedAnimal ? 'Update Animal' : 'Register Animal'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Animal Details / Health & Milk Logger Modal */}
      {selectedAnimal && (
        <Modal
          isOpen={isDetailModalOpen}
          onClose={() => setIsDetailModalOpen(false)}
          title={`${selectedAnimal.tagId} ${selectedAnimal.name ? `— ${selectedAnimal.name}` : ''}`}
          eyebrow="ANIMAL PROFILE"
          icon={Activity}
          maxWidth="max-w-3xl"
        >
          <div className="p-3 rounded-sm bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <span className="font-bold text-sm text-slate-900">
                {selectedAnimal.breed || selectedAnimal.species}
              </span>
              <div className="flex items-center gap-2">
                <Badge type="species" value={selectedAnimal.species} />
                <Badge type="health" value={selectedAnimal.healthStatus} />
                <span className="text-slate-600 font-mono text-[11px] capitalize">
                  {selectedAnimal.gender} • {selectedAnimal.ageMonths} mo
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-[10px] font-mono uppercase text-slate-500 block">Weight</span>
              <span className="text-lg font-mono font-black text-slate-900">
                {selectedAnimal.weight} kg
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
            <button
              onClick={() => setDetailTab('milk')}
              className={`px-3 py-1.5 rounded-sm font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                detailTab === 'milk'
                  ? 'bg-white text-slate-900 shadow-xs border border-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Milk className="w-3.5 h-3.5 text-sky-600" />
              <span>Milk Records ({selectedAnimal.milkProduction?.length || 0})</span>
            </button>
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
                      placeholder="e.g. FMD, Anthrax, PPR"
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
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-emerald-600 text-white rounded-sm font-semibold hover:bg-emerald-700 border border-emerald-600 transition cursor-pointer"
                  >
                    Save Vaccine Record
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
                      key={idx}
                      className="p-2.5 rounded-sm border border-slate-200 bg-white flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{vac.vaccineName}</p>
                        <p className="text-slate-500 font-mono text-[11px]">
                          {new Date(vac.dateAdministered).toLocaleDateString()}
                          {vac.administeredBy && ` • ${vac.administeredBy}`}
                        </p>
                      </div>
                      <div>
                        {vac.nextDueDate ? (
                          <span className="font-mono font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-sm border border-amber-200 text-[10px]">
                            DUE: {new Date(vac.nextDueDate).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="font-mono text-slate-400 text-[10px]">NO BOOSTER</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {detailTab === 'milk' && (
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
                      onChange={(e) => setMilkForm({ ...milkForm, morningYield: e.target.value })}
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
                      onChange={(e) => setMilkForm({ ...milkForm, eveningYield: e.target.value })}
                      className="w-full px-2.5 py-1.5 font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Fat %</label>
                    <input
                      type="number"
                      step="0.1"
                      value={milkForm.fatPercentage}
                      onChange={(e) => setMilkForm({ ...milkForm, fatPercentage: e.target.value })}
                      className="w-full px-2.5 py-1.5 font-mono"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-sky-600 text-white rounded-sm font-semibold hover:bg-sky-700 border border-sky-600 transition cursor-pointer"
                  >
                    Log Milk Entry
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
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {selectedAnimal.milkProduction?.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-4 text-center text-slate-500">
                          No milk records logged yet.
                        </td>
                      </tr>
                    ) : (
                      selectedAnimal.milkProduction.map((rec, i) => (
                        <tr key={i} className="hover:bg-slate-50">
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
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
