import React, { useState, useEffect, useMemo } from 'react';
import {
  Scale,
  Trash2,
  Save,
  FolderOpen,
  CheckCircle2,
  Activity,
  Layers,
} from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';

export default function RationPlanner() {
  const [animals, setAnimals] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [savedRations, setSavedRations] = useState([]);

  const [selectedAnimalId, setSelectedAnimalId] = useState('');
  const [species, setSpecies] = useState('cow');
  const [targetWeight, setTargetWeight] = useState(450);
  const [dailyMilkYield, setDailyMilkYield] = useState(15);
  const [milkFatPercentage, setMilkFatPercentage] = useState(4.0);
  const [animalGroup, setAnimalGroup] = useState('High-Yielding Lactating Cows');

  const [selectedIngredients, setSelectedIngredients] = useState([]);

  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isPlansModalOpen, setIsPlansModalOpen] = useState(false);
  const [planName, setPlanName] = useState('Daily Lactating Dairy TMR');
  const [planNotes, setPlanNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  useEffect(() => {
    const init = async () => {
      try {
        const [animalsRes, invRes, rationsRes] = await Promise.all([
          api.get('/animals'),
          api.get('/inventory'),
          api.get('/rations'),
        ]);

        if (animalsRes.data.success) setAnimals(animalsRes.data.data);
        if (invRes.data.success) {
          setInventoryItems(invRes.data.data);
          if (invRes.data.data.length > 0) {
            const defaults = invRes.data.data.slice(0, 5).map((item) => {
              let qty = 2;
              if (item.category.includes('Green') || item.category.includes('Forage')) qty = 20;
              else if (item.category.includes('Roughage') || item.name.includes('Straw')) qty = 3;
              else if (item.category.includes('Mineral')) qty = 0.1;
              return {
                _id: item._id,
                name: item.name,
                category: item.category,
                quantityKg: qty,
                costPerKg: item.costPerKg,
                dryMatter: item.nutritionalValues?.dryMatter || 90,
                crudeProtein: item.nutritionalValues?.crudeProtein || 12,
                metabolizableEnergy: item.nutritionalValues?.metabolizableEnergy || 11,
              };
            });
            setSelectedIngredients(defaults);
          }
        }
        if (rationsRes.data.success) setSavedRations(rationsRes.data.data);
      } catch (err) {
        console.error('Error initializing ration planner:', err);
      }
    };

    init();
  }, []);

  const handleAnimalSelect = (id) => {
    setSelectedAnimalId(id);
    if (!id) return;
    const animal = animals.find((a) => a._id === id);
    if (animal) {
      setSpecies(animal.species);
      setTargetWeight(animal.weight || 450);
      const latestMilk = animal.milkProduction?.[0];
      if (latestMilk) {
        setDailyMilkYield(latestMilk.totalYield || 0);
        setMilkFatPercentage(latestMilk.fatPercentage || 4.0);
      } else {
        setDailyMilkYield(0);
      }
      setAnimalGroup(`${animal.tagId} (${animal.name || animal.breed})`);
      setPlanName(`Custom Ration for ${animal.tagId}`);
    }
  };

  const requirements = useMemo(() => {
    const weight = Number(targetWeight) || 450;
    const milk = Number(dailyMilkYield) || 0;
    const fat = Number(milkFatPercentage) || 4.0;
    const fcm = milk * (0.4 + 0.15 * fat);

    let requiredDMI = 0;
    let requiredCPGrams = 0;
    let requiredMEMJ = 0;

    if (species === 'goat' || species === 'sheep') {
      requiredDMI = weight * 0.035 + 0.35 * milk;
      requiredCPGrams = weight * 1.5 + 85 * milk;
      requiredMEMJ = 0.45 * Math.pow(weight, 0.75) + 4.8 * milk;
    } else {
      requiredDMI = weight * 0.022 + 0.33 * fcm;
      requiredCPGrams = weight * 0.9 + 88 * fcm;
      requiredMEMJ = 0.55 * Math.pow(weight, 0.75) + 5.1 * fcm;
    }

    const requiredCPPercentage =
      requiredDMI > 0 ? (requiredCPGrams / (requiredDMI * 1000)) * 100 : 0;

    return {
      dmi: Number(requiredDMI.toFixed(2)),
      cpGrams: Math.round(requiredCPGrams),
      cpPercentage: Number(requiredCPPercentage.toFixed(1)),
      meMJ: Number(requiredMEMJ.toFixed(1)),
    };
  }, [species, targetWeight, dailyMilkYield, milkFatPercentage]);

  const formulatedTotals = useMemo(() => {
    let freshKg = 0;
    let totalDM = 0;
    let totalCPKg = 0;
    let totalEnergyMJ = 0;
    let totalCost = 0;

    const breakdown = selectedIngredients.map((item) => {
      const qty = Number(item.quantityKg) || 0;
      const costPerKg = Number(item.costPerKg) || 0;
      const dmPct = Number(item.dryMatter) || 90;
      const cpPct = Number(item.crudeProtein) || 10;
      const meVal = Number(item.metabolizableEnergy) || 10;

      const itemDM = qty * (dmPct / 100);
      const itemCP = itemDM * (cpPct / 100);
      const itemME = itemDM * meVal;
      const itemCost = qty * costPerKg;

      freshKg += qty;
      totalDM += itemDM;
      totalCPKg += itemCP;
      totalEnergyMJ += itemME;
      totalCost += itemCost;

      return {
        ...item,
        itemDM: Number(itemDM.toFixed(2)),
        itemCPKg: Number(itemCP.toFixed(3)),
        itemME: Number(itemME.toFixed(1)),
        itemCost: Number(itemCost.toFixed(2)),
      };
    });

    const totalCPGrams = Math.round(totalCPKg * 1000);
    const crudeProteinPercentage =
      totalDM > 0 ? Number(((totalCPKg / totalDM) * 100).toFixed(2)) : 0;
    const energyDensityME =
      totalDM > 0 ? Number((totalEnergyMJ / totalDM).toFixed(2)) : 0;
    const costPerLiter =
      dailyMilkYield > 0 ? Number((totalCost / dailyMilkYield).toFixed(2)) : 0;

    return {
      breakdown,
      freshKg: Number(freshKg.toFixed(2)),
      totalDM: Number(totalDM.toFixed(2)),
      totalCPGrams,
      crudeProteinPercentage,
      totalEnergyMJ: Number(totalEnergyMJ.toFixed(1)),
      energyDensityME,
      totalCost: Number(totalCost.toFixed(2)),
      costPerLiter,
    };
  }, [selectedIngredients, dailyMilkYield]);

  const dmiRatio = requirements.dmi > 0 ? (formulatedTotals.totalDM / requirements.dmi) * 100 : 100;
  const cpRatio = requirements.cpGrams > 0 ? (formulatedTotals.totalCPGrams / requirements.cpGrams) * 100 : 100;
  const meRatio = requirements.meMJ > 0 ? (formulatedTotals.totalEnergyMJ / requirements.meMJ) * 100 : 100;

  const getAdequacyBadge = (ratio) => {
    if (ratio < 95) {
      return (
        <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-amber-50 text-amber-800 border border-amber-200">
          DEFICIT ({Math.round(ratio)}%)
        </span>
      );
    }
    if (ratio > 115) {
      return (
        <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-blue-50 text-blue-700 border border-blue-200">
          SURPLUS ({Math.round(ratio)}%)
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
        BALANCED ({Math.round(ratio)}%)
      </span>
    );
  };

  const handleUpdateQuantity = (index, value) => {
    const updated = [...selectedIngredients];
    updated[index].quantityKg = Math.max(0, Number(value));
    setSelectedIngredients(updated);
  };

  const handleRemoveIngredient = (index) => {
    setSelectedIngredients(selectedIngredients.filter((_, i) => i !== index));
  };

  const handleAddIngredientFromInventory = (invItem) => {
    if (selectedIngredients.some((i) => i._id === invItem._id)) {
      alert(`"${invItem.name}" is already included in your formulation.`);
      return;
    }
    setSelectedIngredients([
      ...selectedIngredients,
      {
        _id: invItem._id,
        name: invItem.name,
        category: invItem.category,
        quantityKg: 1,
        costPerKg: invItem.costPerKg,
        dryMatter: invItem.nutritionalValues?.dryMatter || 90,
        crudeProtein: invItem.nutritionalValues?.crudeProtein || 12,
        metabolizableEnergy: invItem.nutritionalValues?.metabolizableEnergy || 11,
      },
    ]);
  };

  const handleSaveRationPlan = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveSuccess('');
    try {
      const payload = {
        name: planName,
        animalId: selectedAnimalId || null,
        animalGroup,
        species,
        targetWeight: Number(targetWeight),
        dailyMilkYield: Number(dailyMilkYield),
        milkFatPercentage: Number(milkFatPercentage),
        selectedIngredients: selectedIngredients.map((item) => ({
          ingredient: item._id,
          name: item.name,
          category: item.category,
          quantityKg: item.quantityKg,
          costPerKg: item.costPerKg,
          dryMatter: item.dryMatter,
          crudeProtein: item.crudeProtein,
          metabolizableEnergy: item.metabolizableEnergy,
        })),
        notes: planNotes,
      };

      const res = await api.post('/rations', payload);
      if (res.data.success) {
        setSaveSuccess('Ration plan saved successfully!');
        setSavedRations([res.data.data, ...savedRations]);
        setTimeout(() => {
          setIsSaveModalOpen(false);
          setSaveSuccess('');
        }, 1200);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save ration plan');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadPlan = (plan) => {
    setPlanName(plan.name);
    setAnimalGroup(plan.animalGroup || 'Custom Group');
    setSpecies(plan.species || 'cow');
    setTargetWeight(plan.targetWeight || 450);
    setDailyMilkYield(plan.dailyMilkYield || 0);
    setMilkFatPercentage(plan.milkFatPercentage || 4.0);
    if (plan.animalId) {
      setSelectedAnimalId(
        typeof plan.animalId === 'object' ? plan.animalId._id : plan.animalId
      );
    } else {
      setSelectedAnimalId('');
    }

    if (plan.selectedIngredients && plan.selectedIngredients.length > 0) {
      setSelectedIngredients(
        plan.selectedIngredients.map((item) => {
          const invMatch = inventoryItems.find(
            (i) => i.name.toLowerCase() === item.name.toLowerCase()
          );
          return {
            _id: item.ingredient || invMatch?._id || Math.random().toString(),
            name: item.name,
            category: item.category || invMatch?.category || 'Feed',
            quantityKg: item.quantityKg,
            costPerKg: item.costPerKg || invMatch?.costPerKg || 0,
            dryMatter: invMatch?.nutritionalValues?.dryMatter || 90,
            crudeProtein: invMatch?.nutritionalValues?.crudeProtein || 12,
            metabolizableEnergy: invMatch?.nutritionalValues?.metabolizableEnergy || 11,
          };
        })
      );
    }
    setIsPlansModalOpen(false);
  };

  return (
    <div className="space-y-4">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Ration Formulation &amp; Nutrition Balancer</span>
            <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-700">
              NRC STANDARDS
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Formulate balanced diets: Dry Matter Intake, Crude Protein %, ME Energy &amp; daily cost
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsPlansModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            <FolderOpen className="w-3.5 h-3.5 text-sky-600" />
            <span>Saved Plans (<span className="font-mono">{savedRations.length}</span>)</span>
          </button>
          <button
            onClick={() => setIsSaveModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save Formulation</span>
          </button>
        </div>
      </div>

      {/* Step 1: Animal Specifications */}
      <div className="bg-white rounded-sm border border-slate-200 p-4 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-emerald-600" />
            <span>Step 1: Animal Target &amp; Nutritional Requirements</span>
          </h2>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono uppercase text-slate-500">Herd Animal:</span>
            <select
              value={selectedAnimalId}
              onChange={(e) => handleAnimalSelect(e.target.value)}
              className="text-xs px-2.5 py-1 font-medium"
            >
              <option value="">-- Manual Target --</option>
              {animals.map((a) => (
                <option key={a._id} value={a._id}>
                  {a.tagId} - {a.name || a.breed} ({a.weight}kg)
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 mb-1">Species</label>
            <select
              value={species}
              onChange={(e) => setSpecies(e.target.value)}
              className="w-full px-2.5 py-1.5 font-medium"
            >
              <option value="cow">Dairy Cow / Cattle</option>
              <option value="goat">Dairy Goat</option>
              <option value="buffalo">Buffalo</option>
              <option value="sheep">Sheep</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">Body Weight (kg)</label>
            <input
              type="number"
              min="10"
              value={targetWeight}
              onChange={(e) => setTargetWeight(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 font-mono font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">Daily Milk Yield (L)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={dailyMilkYield}
              onChange={(e) => setDailyMilkYield(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 font-mono font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">Milk Fat %</label>
            <input
              type="number"
              step="0.1"
              min="2"
              max="10"
              value={milkFatPercentage}
              onChange={(e) => setMilkFatPercentage(Number(e.target.value))}
              className="w-full px-2.5 py-1.5 font-mono font-semibold"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3 rounded-sm bg-slate-50 border border-slate-200 text-xs">
            <span className="text-[10px] font-mono uppercase text-slate-500 block">
              Required Dry Matter (DMI)
            </span>
            <span className="text-lg font-mono font-black text-slate-900">
              {requirements.dmi} kg DM/d
            </span>
            <span className="text-[11px] font-mono text-slate-500 block">
              ~{((requirements.dmi / targetWeight) * 100).toFixed(1)}% BW
            </span>
          </div>

          <div className="p-3 rounded-sm bg-emerald-50/70 border border-emerald-200 text-xs">
            <span className="text-[10px] font-mono uppercase text-emerald-700 block">
              Required Crude Protein (CP)
            </span>
            <span className="text-lg font-mono font-black text-emerald-900">
              {requirements.cpPercentage}% ({requirements.cpGrams}g)
            </span>
            <span className="text-[11px] font-mono text-emerald-700 block">
              Maint + {dailyMilkYield}L Milk
            </span>
          </div>

          <div className="p-3 rounded-sm bg-sky-50/70 border border-sky-200 text-xs">
            <span className="text-[10px] font-mono uppercase text-sky-700 block">
              Required Energy (ME)
            </span>
            <span className="text-lg font-mono font-black text-sky-900">
              {requirements.meMJ} MJ ME
            </span>
            <span className="text-[11px] font-mono text-sky-700 block">
              Metabolizable energy target
            </span>
          </div>
        </div>
      </div>

      {/* Step 2: Ingredient Allocation */}
      <div className="bg-white rounded-sm border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-2.5">
          <div>
            <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>Step 2: Feed Ingredient Allocation (Daily Fresh Intake)</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Adjust fresh kilograms. Nutritional values and costs recalculate live.
            </p>
          </div>

          <select
            onChange={(e) => {
              const item = inventoryItems.find((i) => i._id === e.target.value);
              if (item) {
                handleAddIngredientFromInventory(item);
                e.target.value = '';
              }
            }}
            defaultValue=""
            className="text-xs border border-emerald-300 rounded-sm px-2.5 py-1.5 bg-emerald-50 font-semibold text-emerald-800 cursor-pointer"
          >
            <option value="" disabled>
              + Add Ingredient from Inventory
            </option>
            {inventoryItems.map((item) => (
              <option key={item._id} value={item._id}>
                {item.name} ({item.category}) - ৳{item.costPerKg}/kg
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto border border-slate-200 rounded-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px] tracking-wider uppercase">
              <tr>
                <th className="py-2 px-3">Ingredient</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3 text-center w-32">Fresh (kg)</th>
                <th className="py-2 px-3 text-right">Cost/kg</th>
                <th className="py-2 px-3 text-right">DM (kg)</th>
                <th className="py-2 px-3 text-right">CP (kg)</th>
                <th className="py-2 px-3 text-right">ME (MJ)</th>
                <th className="py-2 px-3 text-right">Cost (৳)</th>
                <th className="py-2 px-3 text-center w-12">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {selectedIngredients.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-6 text-center text-slate-500">
                    No ingredients added yet. Select an ingredient from the dropdown above.
                  </td>
                </tr>
              ) : (
                formulatedTotals.breakdown.map((item, index) => (
                  <tr key={item._id || index} className="hover:bg-slate-50/80">
                    <td className="py-2 px-3 font-bold text-slate-900">{item.name}</td>
                    <td className="py-2 px-3 text-slate-500 text-[11px]">{item.category}</td>
                    <td className="py-2 px-3 text-center">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={item.quantityKg}
                        onChange={(e) => handleUpdateQuantity(index, e.target.value)}
                        className="w-20 px-2 py-1 text-center font-mono font-bold"
                      />
                    </td>
                    <td className="py-2 px-3 text-right font-mono text-slate-700">
                      ৳{item.costPerKg}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-slate-800">
                      {item.itemDM}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-700">
                      {item.itemCPKg}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-sky-700">
                      {item.itemME}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-extrabold text-slate-900">
                      ৳{item.itemCost}
                    </td>
                    <td className="py-2 px-3 text-center">
                      <button
                        onClick={() => handleRemoveIngredient(index)}
                        className="p-1 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
            {selectedIngredients.length > 0 && (
              <tfoot className="bg-slate-50 font-mono font-bold border-t border-slate-200 text-slate-900">
                <tr>
                  <td className="py-2.5 px-3 font-sans" colSpan={2}>
                    Total Daily Ration Intake:
                  </td>
                  <td className="py-2.5 px-3 text-center text-emerald-800">
                    {formulatedTotals.freshKg} kg
                  </td>
                  <td className="py-2.5 px-3 text-right">—</td>
                  <td className="py-2.5 px-3 text-right">{formulatedTotals.totalDM} kg</td>
                  <td className="py-2.5 px-3 text-right text-emerald-700">
                    {formulatedTotals.crudeProteinPercentage}%
                  </td>
                  <td className="py-2.5 px-3 text-right text-sky-700">
                    {formulatedTotals.totalEnergyMJ} MJ
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-emerald-700">
                    ৳{formulatedTotals.totalCost}
                  </td>
                  <td className="py-2.5 px-3" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Step 3: Adequacy Comparison */}
      <div className="bg-white rounded-sm border border-slate-200 p-4 shadow-xs space-y-3.5">
        <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2.5">
          <Scale className="w-3.5 h-3.5 text-emerald-600" />
          <span>Step 3: Nutritional Adequacy vs. Standard Requirement</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          <div className="p-3.5 rounded-sm border border-slate-200 bg-slate-50/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800">Dry Matter Intake (DMI)</span>
              {getAdequacyBadge(dmiRatio)}
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500">Formulated:</span>
              <span className="font-mono font-extrabold text-base text-slate-900">
                {formulatedTotals.totalDM} kg
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs text-slate-500">
              <span>Required:</span>
              <span className="font-mono font-semibold">{requirements.dmi} kg</span>
            </div>
            <div className="w-full bg-slate-200 rounded-xs h-2 overflow-hidden">
              <div
                className={`h-2 rounded-xs transition-all duration-300 ${
                  dmiRatio < 95 ? 'bg-amber-500' : dmiRatio > 115 ? 'bg-blue-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(dmiRatio, 100)}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-sm border border-slate-200 bg-slate-50/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800">Crude Protein (CP %)</span>
              {getAdequacyBadge(cpRatio)}
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500">Formulated:</span>
              <span className="font-mono font-extrabold text-base text-emerald-700">
                {formulatedTotals.crudeProteinPercentage}% ({formulatedTotals.totalCPGrams}g)
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs text-slate-500">
              <span>Required:</span>
              <span className="font-mono font-semibold">
                {requirements.cpPercentage}% ({requirements.cpGrams}g)
              </span>
            </div>
            <div className="w-full bg-slate-200 rounded-xs h-2 overflow-hidden">
              <div
                className={`h-2 rounded-xs transition-all duration-300 ${
                  cpRatio < 95 ? 'bg-amber-500' : cpRatio > 115 ? 'bg-blue-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(cpRatio, 100)}%` }}
              />
            </div>
          </div>

          <div className="p-3.5 rounded-sm border border-slate-200 bg-slate-50/60 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-xs text-slate-800">Metabolizable Energy (ME)</span>
              {getAdequacyBadge(meRatio)}
            </div>
            <div className="flex items-baseline justify-between text-xs">
              <span className="text-slate-500">Formulated:</span>
              <span className="font-mono font-extrabold text-base text-sky-700">
                {formulatedTotals.totalEnergyMJ} MJ
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs text-slate-500">
              <span>Required:</span>
              <span className="font-mono font-semibold">{requirements.meMJ} MJ</span>
            </div>
            <div className="w-full bg-slate-200 rounded-xs h-2 overflow-hidden">
              <div
                className={`h-2 rounded-xs transition-all duration-300 ${
                  meRatio < 95 ? 'bg-amber-500' : meRatio > 115 ? 'bg-blue-500' : 'bg-emerald-500'
                }`}
                style={{ width: `${Math.min(meRatio, 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Economics Strip */}
        <div className="p-3.5 rounded-sm bg-slate-900 text-white border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-mono text-emerald-400 font-semibold uppercase tracking-wider">
              RATION ECONOMICS &amp; PROFITABILITY
            </span>
            <div className="flex flex-wrap items-baseline gap-4 mt-1">
              <div>
                <span className="text-xl font-mono font-black">
                  ৳{formulatedTotals.totalCost}
                </span>
                <span className="text-xs text-slate-400 ml-1.5">daily feed cost / animal</span>
              </div>
              {dailyMilkYield > 0 && (
                <div className="border-l border-slate-700 pl-4">
                  <span className="text-xl font-mono font-black text-emerald-400">
                    ৳{formulatedTotals.costPerLiter}
                  </span>
                  <span className="text-xs text-slate-400 ml-1.5">feed cost / Liter milk</span>
                </div>
              )}
            </div>
          </div>

          <button
            onClick={() => setIsSaveModalOpen(true)}
            className="w-full sm:w-auto px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-sm text-xs transition flex items-center justify-center gap-1.5 cursor-pointer border border-emerald-500"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Save This Formulation Plan</span>
          </button>
        </div>
      </div>

      {/* Save Plan Modal */}
      <Modal
        isOpen={isSaveModalOpen}
        onClose={() => setIsSaveModalOpen(false)}
        title="Save Ration Formulation Plan"
        eyebrow="RATION PLAN"
        icon={Save}
        maxWidth="max-w-md"
      >
        {saveSuccess && (
          <div className="mb-3 p-2.5 rounded-sm bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span>{saveSuccess}</span>
          </div>
        )}

        <form onSubmit={handleSaveRationPlan} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold text-slate-700 mb-1">Plan Name *</label>
            <input
              type="text"
              required
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              placeholder="e.g. High Producing Milking Cow TMR"
              className="w-full px-3 py-1.5"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Animal Group / Target Category
            </label>
            <input
              type="text"
              value={animalGroup}
              onChange={(e) => setAnimalGroup(e.target.value)}
              placeholder="e.g. Milking Herd Shed 1"
              className="w-full px-3 py-1.5"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Notes &amp; Mixing Instructions
            </label>
            <textarea
              rows={2}
              value={planNotes}
              onChange={(e) => setPlanNotes(e.target.value)}
              placeholder="Feed in two halves (morning & evening), mix minerals uniformly..."
              className="w-full px-3 py-1.5"
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold border border-emerald-600 transition cursor-pointer"
            >
              {saving ? 'Saving...' : 'Confirm & Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Saved Plans Modal */}
      <Modal
        isOpen={isPlansModalOpen}
        onClose={() => setIsPlansModalOpen(false)}
        title="Saved Ration Formulation Plans"
        eyebrow="TEMPLATES"
        icon={FolderOpen}
        maxWidth="max-w-2xl"
      >
        <div className="space-y-2.5">
          {savedRations.length === 0 ? (
            <p className="text-center text-xs text-slate-500 py-8">
              No saved ration plans yet. Create and save your first formulation above!
            </p>
          ) : (
            savedRations.map((plan) => (
              <div
                key={plan._id}
                className="p-3 rounded-sm border border-slate-200 hover:border-emerald-300 bg-slate-50/50 hover:bg-emerald-50/30 transition flex items-center justify-between gap-4 text-xs"
              >
                <div>
                  <h4 className="font-bold text-slate-900">{plan.name}</h4>
                  <p className="text-slate-600 font-mono text-[11px] mt-0.5">
                    {plan.targetWeight}kg {plan.species} • Milk: {plan.dailyMilkYield} L/d
                  </p>
                  <p className="text-emerald-700 font-mono font-semibold text-[11px] mt-0.5">
                    CP: {plan.calculatedNutrition?.crudeProteinPercentage}% • ME:{' '}
                    {plan.calculatedNutrition?.metabolizableEnergyMJ} MJ • Cost: ৳{plan.totalCost}/d
                  </p>
                </div>

                <button
                  onClick={() => handleLoadPlan(plan)}
                  className="px-3 py-1.5 rounded-sm bg-emerald-600 text-white font-semibold hover:bg-emerald-700 border border-emerald-600 transition shrink-0 cursor-pointer"
                >
                  Load Plan
                </button>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
