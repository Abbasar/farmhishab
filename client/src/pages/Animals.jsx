import React, { useState, useEffect } from 'react';
import {
  Plus,
  Search,
  Filter,
  Syringe,
  Milk,
  Edit2,
  Trash2,
  Calendar,
  Weight,
  Activity,
  AlertCircle,
  Eye,
  CheckCircle,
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

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [selectedAnimal, setSelectedAnimal] = useState(null);
  const [detailTab, setDetailTab] = useState('vaccination'); // vaccination or milk

  // New Animal Form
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

  // Sub-forms for detail modal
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
      setFormError(
        err.response?.data?.message || 'Failed to save animal record'
      );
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
      const res = await api.post(
        `/animals/${selectedAnimal._id}/vaccinations`,
        vaccineForm
      );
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
    <div className="flex-1 p-4 md:p-8 space-y-6 max-w-7xl mx-auto w-full">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
            Livestock Animal Registry
          </h1>
          <p className="text-xs text-slate-600 mt-1">
            Manage cattle, goats, vaccination schedules, and daily milk yields
          </p>
        </div>

        <button
          onClick={() => handleOpenAdd()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs font-semibold shadow-md shadow-emerald-600/30 transition cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Register New Animal</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs flex flex-col md:flex-row items-center justify-between gap-4">
        <form onSubmit={handleSearch} className="relative w-full md:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Search by Tag ID, Name, Breed..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500"
          />
        </form>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Filter className="w-3.5 h-3.5" />
            <span className="font-medium">Species:</span>
            <select
              value={speciesFilter}
              onChange={(e) => setSpeciesFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
            >
              <option value="all">All Species</option>
              <option value="cow">Cow / Cattle</option>
              <option value="goat">Goat</option>
              <option value="buffalo">Buffalo</option>
              <option value="sheep">Sheep</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <span className="font-medium">Status:</span>
            <select
              value={healthFilter}
              onChange={(e) => setHealthFilter(e.target.value)}
              className="border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:ring-2 focus:ring-emerald-500 bg-white"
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

      {/* Livestock Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-100 text-slate-600 uppercase font-semibold text-[11px] tracking-wider">
              <tr>
                <th className="px-5 py-3.5">Tag ID & Name</th>
                <th className="px-5 py-3.5">Species / Breed</th>
                <th className="px-5 py-3.5">Gender & Age</th>
                <th className="px-5 py-3.5">Weight</th>
                <th className="px-5 py-3.5">Health Status</th>
                <th className="px-5 py-3.5">Latest Daily Milk</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-600">
                    Loading livestock records...
                  </td>
                </tr>
              ) : animals.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-10 text-center text-slate-600">
                    No livestock records found. Click "Register New Animal" to add one.
                  </td>
                </tr>
              ) : (
                animals.map((animal) => {
                  const latestMilk = animal.milkProduction?.[0];
                  return (
                    <tr
                      key={animal._id}
                      className="hover:bg-slate-50/70 transition duration-150"
                    >
                      <td className="px-5 py-4">
                        <div className="font-bold text-slate-900 text-sm">
                          {animal.tagId}
                        </div>
                        {animal.name && (
                          <div className="text-slate-600 text-xs">{animal.name}</div>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-1.5 mb-1">
                          <Badge type="species" value={animal.species} />
                        </div>
                        <div className="text-slate-600 text-[11px]">
                          {animal.breed}
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <span className="capitalize font-medium text-slate-700">
                          {animal.gender}
                        </span>
                        <div className="text-slate-600 text-[11px]">
                          {animal.ageMonths} months
                        </div>
                      </td>
                      <td className="px-5 py-4 font-semibold text-slate-800">
                        {animal.weight} kg
                      </td>
                      <td className="px-5 py-4">
                        <Badge type="health" value={animal.healthStatus} />
                        <span className="block text-[10px] text-slate-600 uppercase mt-0.5">
                          {animal.stage}
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        {latestMilk ? (
                          <div>
                            <span className="font-bold text-sky-600">
                              {latestMilk.totalYield} L/day
                            </span>
                            <span className="block text-[10px] text-slate-600">
                              M: {latestMilk.morningYield}L / E: {latestMilk.eveningYield}L
                            </span>
                          </div>
                        ) : (
                          <span className="text-slate-600 italic">None logged</span>
                        )}
                      </td>
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenDetail(animal)}
                            title="View Health & Milk Logs"
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleOpenAdd(animal)}
                            title="Edit Animal"
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-700 hover:bg-slate-100 transition"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() =>
                              handleDeleteAnimal(animal._id, animal.tagId)
                            }
                            title="Delete Animal"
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

      {/* Add / Edit Animal Modal */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        title={selectedAnimal ? 'Edit Animal Details' : 'Register New Livestock'}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-500" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleSubmitAnimal} className="space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Tag ID * (Ear Tag / Identifier)
              </label>
              <input
                type="text"
                required
                value={formData.tagId}
                onChange={(e) =>
                  setFormData({ ...formData, tagId: e.target.value })
                }
                placeholder="e.g. COW-106"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Friendly Name (Optional)
              </label>
              <input
                type="text"
                value={formData.name}
                onChange={(e) =>
                  setFormData({ ...formData, name: e.target.value })
                }
                placeholder="e.g. Sundori"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Species *
              </label>
              <select
                value={formData.species}
                onChange={(e) =>
                  setFormData({ ...formData, species: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                <option value="cow">Cow / Cattle</option>
                <option value="goat">Goat</option>
                <option value="buffalo">Buffalo</option>
                <option value="sheep">Sheep</option>
                <option value="poultry">Poultry</option>
              </select>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Breed
              </label>
              <input
                type="text"
                value={formData.breed}
                onChange={(e) =>
                  setFormData({ ...formData, breed: e.target.value })
                }
                placeholder="e.g. Holstein Friesian"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Gender
              </label>
              <select
                value={formData.gender}
                onChange={(e) =>
                  setFormData({ ...formData, gender: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 bg-white"
              >
                <option value="female">Female</option>
                <option value="male">Male</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Age (Months) *
              </label>
              <input
                type="number"
                required
                min="0"
                value={formData.ageMonths}
                onChange={(e) =>
                  setFormData({ ...formData, ageMonths: e.target.value })
                }
                placeholder="36"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Weight (kg) *
              </label>
              <input
                type="number"
                required
                min="0"
                value={formData.weight}
                onChange={(e) =>
                  setFormData({ ...formData, weight: e.target.value })
                }
                placeholder="450"
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Health Status *
              </label>
              <select
                value={formData.healthStatus}
                onChange={(e) =>
                  setFormData({ ...formData, healthStatus: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 bg-white"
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
              <label className="block font-semibold text-slate-700 mb-1">
                Production Stage
              </label>
              <select
                value={formData.stage}
                onChange={(e) =>
                  setFormData({ ...formData, stage: e.target.value })
                }
                className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500 bg-white"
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
              Veterinary & Farm Notes
            </label>
            <textarea
              rows={2}
              value={formData.notes}
              onChange={(e) =>
                setFormData({ ...formData, notes: e.target.value })
              }
              placeholder="Sire info, breeding dates, special dietary needs..."
              className="w-full px-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-emerald-500"
            />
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
          title={`Animal Profile: ${selectedAnimal.tagId} ${selectedAnimal.name ? `(${selectedAnimal.name})` : ''}`}
          maxWidth="max-w-3xl"
        >
          {/* Header Specs */}
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <span className="font-bold text-sm text-slate-900">
                {selectedAnimal.breed || selectedAnimal.species}
              </span>
              <div className="flex items-center gap-2">
                <Badge type="species" value={selectedAnimal.species} />
                <Badge type="health" value={selectedAnimal.healthStatus} />
                <span className="text-slate-600 capitalize">
                  {selectedAnimal.gender} • {selectedAnimal.ageMonths} mo
                </span>
              </div>
            </div>
            <div className="text-right">
              <span className="text-slate-600 block">Weight</span>
              <span className="text-lg font-extrabold text-slate-900">
                {selectedAnimal.weight} kg
              </span>
            </div>
          </div>

          {/* Tab Navigation */}
          <div className="flex items-center gap-4 mt-6 border-b border-slate-200 text-xs">
            <button
              onClick={() => setDetailTab('vaccination')}
              className={`pb-2.5 font-bold flex items-center gap-2 transition border-b-2 ${
                detailTab === 'vaccination'
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Syringe className="w-4 h-4" />
              <span>Vaccination History ({selectedAnimal.vaccinationHistory?.length || 0})</span>
            </button>
            <button
              onClick={() => setDetailTab('milk')}
              className={`pb-2.5 font-bold flex items-center gap-2 transition border-b-2 ${
                detailTab === 'milk'
                  ? 'border-emerald-600 text-emerald-700'
                  : 'border-transparent text-slate-500 hover:text-slate-700'
              }`}
            >
              <Milk className="w-4 h-4" />
              <span>Daily Milk Records ({selectedAnimal.milkProduction?.length || 0})</span>
            </button>
          </div>

          {/* Tab 1: Vaccination */}
          {detailTab === 'vaccination' && (
            <div className="mt-4 space-y-6">
              {/* Add Vaccine Form */}
              <form
                onSubmit={handleAddVaccine}
                className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-100 text-xs space-y-3"
              >
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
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
                        setVaccineForm({
                          ...vaccineForm,
                          vaccineName: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Administered Date</label>
                    <input
                      type="date"
                      value={vaccineForm.dateAdministered}
                      onChange={(e) =>
                        setVaccineForm({
                          ...vaccineForm,
                          dateAdministered: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Next Due Date</label>
                    <input
                      type="date"
                      value={vaccineForm.nextDueDate}
                      onChange={(e) =>
                        setVaccineForm({
                          ...vaccineForm,
                          nextDueDate: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 transition"
                  >
                    Save Vaccine Record
                  </button>
                </div>
              </form>

              {/* Vaccine List */}
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-700 text-xs">
                  Vaccination Timeline
                </h4>
                {selectedAnimal.vaccinationHistory?.length === 0 ? (
                  <p className="text-slate-600 text-xs italic">
                    No vaccinations registered yet.
                  </p>
                ) : (
                  selectedAnimal.vaccinationHistory.map((vac, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-xl border border-slate-100 bg-white flex items-center justify-between text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900">{vac.vaccineName}</p>
                        <p className="text-slate-600 text-[11px]">
                          Administered: {new Date(vac.dateAdministered).toLocaleDateString()}
                          {vac.administeredBy && ` by ${vac.administeredBy}`}
                        </p>
                      </div>
                      <div className="text-right">
                        {vac.nextDueDate ? (
                          <span className="font-medium text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200 text-[11px]">
                            Next Due: {new Date(vac.nextDueDate).toLocaleDateString()}
                          </span>
                        ) : (
                          <span className="text-slate-600 text-[11px]">No booster</span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Tab 2: Daily Milk Production */}
          {detailTab === 'milk' && (
            <div className="mt-4 space-y-6">
              {/* Add Milk Log Form */}
              <form
                onSubmit={handleAddMilk}
                className="p-4 rounded-xl bg-sky-50/50 border border-sky-100 text-xs space-y-3"
              >
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Milk className="w-3.5 h-3.5 text-sky-600" />
                  <span>Log Daily Milk Yield</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-slate-600 mb-1">Date</label>
                    <input
                      type="date"
                      value={milkForm.date}
                      onChange={(e) =>
                        setMilkForm({ ...milkForm, date: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Morning Yield (L)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      placeholder="e.g. 8.5"
                      value={milkForm.morningYield}
                      onChange={(e) =>
                        setMilkForm({
                          ...milkForm,
                          morningYield: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Evening Yield (L)</label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      required
                      placeholder="e.g. 6.5"
                      value={milkForm.eveningYield}
                      onChange={(e) =>
                        setMilkForm({
                          ...milkForm,
                          eveningYield: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-600 mb-1">Fat %</label>
                    <input
                      type="number"
                      step="0.1"
                      value={milkForm.fatPercentage}
                      onChange={(e) =>
                        setMilkForm({
                          ...milkForm,
                          fatPercentage: e.target.value,
                        })
                      }
                      className="w-full px-2.5 py-1.5 border border-slate-200 rounded-lg bg-white"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 bg-sky-600 text-white rounded-lg font-semibold hover:bg-sky-700 transition"
                  >
                    Log Milk Entry
                  </button>
                </div>
              </form>

              {/* Milk History Table */}
              <div className="space-y-2">
                <h4 className="font-semibold text-slate-700 text-xs">
                  Production History
                </h4>
                <div className="overflow-x-auto border border-slate-100 rounded-xl">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-600 font-semibold border-b border-slate-100">
                      <tr>
                        <th className="px-3.5 py-2">Date</th>
                        <th className="px-3.5 py-2">Morning</th>
                        <th className="px-3.5 py-2">Evening</th>
                        <th className="px-3.5 py-2">Total Yield</th>
                        <th className="px-3.5 py-2">Fat %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {selectedAnimal.milkProduction?.length === 0 ? (
                        <tr>
                          <td colSpan={5} className="px-3.5 py-4 text-center text-slate-600 italic">
                            No milk records logged yet.
                          </td>
                        </tr>
                      ) : (
                        selectedAnimal.milkProduction.map((rec, i) => (
                          <tr key={i} className="hover:bg-slate-50">
                            <td className="px-3.5 py-2 font-medium">
                              {new Date(rec.date).toLocaleDateString()}
                            </td>
                            <td className="px-3.5 py-2 text-slate-600">
                              {rec.morningYield} L
                            </td>
                            <td className="px-3.5 py-2 text-slate-600">
                              {rec.eveningYield} L
                            </td>
                            <td className="px-3.5 py-2 font-bold text-sky-600">
                              {rec.totalYield} L
                            </td>
                            <td className="px-3.5 py-2 text-slate-600">
                              {rec.fatPercentage}%
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}
