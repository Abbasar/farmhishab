import React, { useState, useEffect, useMemo } from 'react';
import {
  Scale,
  Trash2,
  Save,
  FolderOpen,
  CheckCircle2,
  Activity,
  Layers,
  Sparkles,
  AlertTriangle,
  Info,
  X,
  Edit2,
  Printer,
} from 'lucide-react';
import api from '../api/axios';
import Modal from '../components/Modal';
import { optimizePoultryRation, getDefaultInclusionLimits } from '../utils/rationOptimizer';
import { useFarm } from '../context/FarmContext';

const FEED_STAGES = {
  cow: [
    { id: 'lactating_mid', label: 'Mid / Late Lactating Cow' },
    { id: 'lactating_early', label: 'Early / High-Yield Lactating' },
    { id: 'calf_starter', label: 'Calf Starter (0–3 Months)' },
    { id: 'heifer_grower', label: 'Heifer / Growing (3–18 Mo)' },
    { id: 'dry_pregnant', label: 'Dry / Transition Pregnant' },
    { id: 'bull_fattening', label: 'Beef Fattening / Bull' },
  ],
  buffalo: [
    { id: 'lactating_mid', label: 'Mid / Late Lactating Buffalo' },
    { id: 'lactating_early', label: 'Early / High-Yield Lactating' },
    { id: 'calf_starter', label: 'Calf Starter (0–3 Months)' },
    { id: 'heifer_grower', label: 'Heifer / Growing (3–18 Mo)' },
    { id: 'dry_pregnant', label: 'Dry / Transition Pregnant' },
    { id: 'bull_fattening', label: 'Fattening / Breeding Bull' },
  ],
  goat: [
    { id: 'goat_lactating', label: 'Lactating Doe' },
    { id: 'kid_starter', label: 'Kid Starter (0–3 Months)' },
    { id: 'goat_grower', label: 'Growing / Fattening Goat' },
    { id: 'goat_dry', label: 'Dry / Maintenance Goat' },
  ],
  sheep: [
    { id: 'goat_lactating', label: 'Lactating Ewe' },
    { id: 'kid_starter', label: 'Lamb Starter (0–3 Months)' },
    { id: 'goat_grower', label: 'Growing / Fattening Sheep' },
    { id: 'goat_dry', label: 'Dry / Maintenance Sheep' },
  ],
  poultry: [
    { id: 'broiler_starter', label: 'Broiler Starter (0–14 Days)' },
    { id: 'broiler_grower', label: 'Broiler Grower (15–28 Days)' },
    { id: 'broiler_finisher', label: 'Broiler Finisher (29+ Days)' },
    { id: 'layer_starter', label: 'Layer Chick Starter (0–6 Wks)' },
    { id: 'layer_grower', label: 'Layer Grower / Pullet (7–18 Wks)' },
    { id: 'layer_peak', label: 'Layer Production (Peak Lay)' },
    { id: 'sonali_starter', label: 'Sonali Starter (0–4 Wks)' },
    { id: 'sonali_grower', label: 'Sonali Grower / Finisher' },
  ],
};

export default function RationPlanner() {
  const { activeFarm } = useFarm();
  const [animals, setAnimals] = useState([]);
  const [inventoryItems, setInventoryItems] = useState([]);
  const [savedRations, setSavedRations] = useState([]);

  const [selectedAnimalId, setSelectedAnimalId] = useState('');
  const [species, setSpecies] = useState('cow');
  const [feedStage, setFeedStage] = useState('lactating_mid');
  const [targetWeight, setTargetWeight] = useState(450);
  const [dailyMilkYield, setDailyMilkYield] = useState(15);
  const [milkFatPercentage, setMilkFatPercentage] = useState(4.0);
  const [animalGroup, setAnimalGroup] = useState('High-Yielding Lactating Cows');

  // Editable Animal Requirement fields
  const [reqDMI, setReqDMI] = useState('14.7');
  const [reqCP, setReqCP] = useState('13.5');
  const [reqME, setReqME] = useState('32265');
  const [reqMEUnit, setReqMEUnit] = useState('kcal/day'); // 'kcal/day' | 'kcal/kg' | 'MJ/day' | 'MJ/kg'
  const [reqMineral, setReqMineral] = useState('2.5');
  const [reqSalt, setReqSalt] = useState('0.35');
  const [dailyFedKg, setDailyFedKg] = useState('10');

  const [selectedIngredients, setSelectedIngredients] = useState([]);
  const [optimizationResult, setOptimizationResult] = useState(null);

  const [isSaveModalOpen, setIsSaveModalOpen] = useState(false);
  const [isPlansModalOpen, setIsPlansModalOpen] = useState(false);
  const [planName, setPlanName] = useState('Daily Lactating Dairy TMR');
  const [planNotes, setPlanNotes] = useState('');
  const [editingPlanId, setEditingPlanId] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');

  const getDefaultStageForSpecies = (sp) => {
    const list = FEED_STAGES[sp] || FEED_STAGES.cow;
    return list[0].id;
  };

  const detectStageFromAnimal = (animal) => {
    const sp = animal.species || 'cow';
    const st = (animal.stage || '').toLowerCase();
    const age = Number(animal.ageMonths) || 0;

    if (sp === 'poultry') {
      if (st === 'layer') {
        if (age <= 42) return 'layer_starter';
        if (age <= 126) return 'layer_grower';
        return 'layer_peak';
      }
      if (st === 'sonali') {
        return age <= 28 ? 'sonali_starter' : 'sonali_grower';
      }
      if (age <= 14) return 'broiler_starter';
      if (age <= 28) return 'broiler_grower';
      return 'broiler_finisher';
    }

    if (sp === 'goat' || sp === 'sheep') {
      if (st === 'calf') return 'kid_starter';
      if (st === 'heifer' || st === 'growing') return 'goat_grower';
      if (st === 'dry') return 'goat_dry';
      return 'goat_lactating';
    }

    if (st === 'calf') return 'calf_starter';
    if (st === 'heifer' || st === 'growing') return 'heifer_grower';
    if (st === 'dry') return 'dry_pregnant';
    if (st === 'bull') return 'bull_fattening';
    return 'lactating_mid';
  };

  const toKcal = (mj) => Math.round(mj * 239.006);

  const computeNrcDefaults = (sp, stageId, wt, milk, fat) => {
    const weight = Number(wt) || (sp === 'poultry' ? 1.5 : 450);
    const m = Number(milk) || 0;
    const f = Number(fat) || 4.0;
    const fcm = m * (0.4 + 0.15 * f);

    // Poultry NRC stage presets (As-Fed: CP%, ME kcal/kg, Mineral%, Salt%)
    if (sp === 'poultry') {
      const poultryTable = {
        broiler_starter: { dmi: 0.04, cp: 23.0, me: 3000, meUnit: 'kcal/kg', mineral: 2.5, salt: 0.35 },
        broiler_grower: { dmi: 0.10, cp: 21.0, me: 3100, meUnit: 'kcal/kg', mineral: 2.2, salt: 0.35 },
        broiler_finisher: { dmi: 0.16, cp: 19.0, me: 3200, meUnit: 'kcal/kg', mineral: 2.0, salt: 0.35 },
        layer_starter: { dmi: 0.035, cp: 20.0, me: 2900, meUnit: 'kcal/kg', mineral: 2.5, salt: 0.35 },
        layer_grower: { dmi: 0.075, cp: 16.0, me: 2750, meUnit: 'kcal/kg', mineral: 2.5, salt: 0.35 },
        layer_peak: { dmi: 0.115, cp: 17.5, me: 2800, meUnit: 'kcal/kg', mineral: 8.5, salt: 0.35 },
        sonali_starter: { dmi: 0.03, cp: 21.0, me: 2900, meUnit: 'kcal/kg', mineral: 2.5, salt: 0.35 },
        sonali_grower: { dmi: 0.075, cp: 18.0, me: 2850, meUnit: 'kcal/kg', mineral: 2.2, salt: 0.35 },
      };
      return poultryTable[stageId] || poultryTable.broiler_grower;
    }

    // Small Ruminant (Goat / Sheep) NRC stage formulas
    if (sp === 'goat' || sp === 'sheep') {
      if (stageId === 'kid_starter') {
        const dmi = Math.max(0.2, weight * 0.04);
        const me = 0.50 * Math.pow(weight, 0.75);
        return { dmi: Number(dmi.toFixed(2)), cp: 17.5, me: toKcal(me), meUnit: 'kcal/day' };
      }
      if (stageId === 'goat_grower') {
        const dmi = weight * 0.038;
        const me = 0.52 * Math.pow(weight, 0.75);
        return { dmi: Number(dmi.toFixed(2)), cp: 15.0, me: toKcal(me), meUnit: 'kcal/day' };
      }
      if (stageId === 'goat_dry') {
        const dmi = weight * 0.028;
        const me = 0.42 * Math.pow(weight, 0.75);
        return { dmi: Number(dmi.toFixed(2)), cp: 11.5, me: toKcal(me), meUnit: 'kcal/day' };
      }
      const dmi = weight * 0.035 + 0.35 * m;
      const cpGrams = weight * 1.5 + 85 * m;
      const me = 0.45 * Math.pow(weight, 0.75) + 4.8 * m;
      const cpPct = dmi > 0 ? (cpGrams / (dmi * 1000)) * 100 : 14;
      return { dmi: Number(dmi.toFixed(2)), cp: Number(cpPct.toFixed(1)), me: toKcal(me), meUnit: 'kcal/day' };
    }

    // Cattle / Buffalo NRC stage formulas
    if (stageId === 'calf_starter') {
      const dmi = Math.max(0.8, weight * 0.03);
      const me = 0.62 * Math.pow(weight, 0.75);
      return { dmi: Number(dmi.toFixed(2)), cp: 18.0, me: toKcal(me), meUnit: 'kcal/day' };
    }
    if (stageId === 'heifer_grower') {
      const dmi = weight * 0.025;
      const me = 0.58 * Math.pow(weight, 0.75);
      return { dmi: Number(dmi.toFixed(2)), cp: 14.5, me: toKcal(me), meUnit: 'kcal/day' };
    }
    if (stageId === 'dry_pregnant') {
      const dmi = weight * 0.020;
      const me = 0.60 * Math.pow(weight, 0.75);
      return { dmi: Number(dmi.toFixed(2)), cp: 12.5, me: toKcal(me), meUnit: 'kcal/day' };
    }
    if (stageId === 'bull_fattening') {
      const dmi = weight * 0.026;
      const me = 0.65 * Math.pow(weight, 0.75);
      return { dmi: Number(dmi.toFixed(2)), cp: 13.5, me: toKcal(me), meUnit: 'kcal/day' };
    }
    if (stageId === 'lactating_early') {
      const dmi = weight * 0.025 + 0.35 * fcm;
      const cpGrams = weight * 1.0 + 95 * fcm;
      const me = 0.55 * Math.pow(weight, 0.75) + 5.2 * fcm;
      const cpPct = dmi > 0 ? Math.max(15.5, (cpGrams / (dmi * 1000)) * 100) : 16.5;
      return { dmi: Number(dmi.toFixed(2)), cp: Number(cpPct.toFixed(1)), me: toKcal(me), meUnit: 'kcal/day' };
    }

    // Default: lactating_mid
    const dmi = weight * 0.022 + 0.33 * fcm;
    const cpGrams = weight * 0.9 + 88 * fcm;
    const me = 0.55 * Math.pow(weight, 0.75) + 5.1 * fcm;
    const cpPct = dmi > 0 ? (cpGrams / (dmi * 1000)) * 100 : 13.5;
    return { dmi: Number(dmi.toFixed(2)), cp: Number(cpPct.toFixed(1)), me: toKcal(me), meUnit: 'kcal/day' };
  };

  useEffect(() => {
    const init = async () => {
      try {
        const [animalsRes, invRes, rationsRes] = await Promise.all([
          api.get('/animals'),
          api.get('/inventory'),
          api.get('/rations'),
        ]);

        if (animalsRes.data.success) {
          setAnimals(animalsRes.data.data);
        }
        if (invRes.data.success) {
          setInventoryItems(invRes.data.data);
          if (invRes.data.data.length > 0) {
            const defaults = invRes.data.data.slice(0, 5).map((item) => {
              let qty = 2;
              if (item.category.includes('Green') || item.category.includes('Forage')) qty = 20;
              else if (item.category.includes('Roughage') || item.name.includes('Straw')) qty = 3;
              else if (item.category.includes('Mineral')) qty = 0.1;
              const limits = getDefaultInclusionLimits(item, 'cow', 'lactating_mid');
              return {
                _id: item._id,
                name: item.name,
                category: item.category,
                quantityKg: qty,
                costPerKg: item.costPerKg,
                dryMatter: item.nutritionalValues?.dryMatter ?? 90,
                crudeProtein: item.nutritionalValues?.crudeProtein ?? 0,
                metabolizableEnergy: item.nutritionalValues?.metabolizableEnergy ?? 0,
                calcium: item.nutritionalValues?.calcium ?? 0,
                phosphorus: item.nutritionalValues?.phosphorus ?? 0,
                minPct: limits.minPct,
                maxPct: limits.maxPct,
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

  const applyNrcToFields = (
    sp = species,
    stageId = feedStage,
    wt = targetWeight,
    milk = dailyMilkYield,
    fat = milkFatPercentage
  ) => {
    const defs = computeNrcDefaults(sp, stageId, wt, milk, fat);
    setReqDMI(String(defs.dmi));
    setReqCP(String(defs.cp));
    setReqME(String(defs.me));
    setReqMEUnit(defs.meUnit);
    if (defs.mineral !== undefined) setReqMineral(String(defs.mineral));
    if (defs.salt !== undefined) setReqSalt(String(defs.salt));
    setDailyFedKg(sp === 'poultry' ? '0.12' : String(Number((defs.dmi * 1.15).toFixed(1))));
  };

  useEffect(() => {
    const ft = activeFarm?.farmType;
    if (!ft || ft === 'mixed') return;
    const defStage = getDefaultStageForSpecies(ft);
    const defWt = ft === 'poultry' ? 1.5 : ft === 'goat' || ft === 'sheep' ? 30 : 450;
    const defMilk = ft === 'poultry' ? 0 : ft === 'goat' || ft === 'sheep' ? 1.5 : 15;
    setSelectedAnimalId('');
    setSpecies(ft);
    setFeedStage(defStage);
    setTargetWeight(defWt);
    setDailyMilkYield(defMilk);
    applyNrcToFields(ft, defStage, defWt, defMilk, milkFatPercentage);
  }, [activeFarm?.id, activeFarm?.farmType]);

  const handleAnimalSelect = (id) => {
    setSelectedAnimalId(id);
    if (!id) {
      applyNrcToFields(species, feedStage, targetWeight, dailyMilkYield, milkFatPercentage);
      return;
    }
    const animal = animals.find((a) => a._id === id);
    if (animal) {
      const sp = animal.species || 'cow';
      const wt = animal.weight || (sp === 'poultry' ? 1.5 : 450);
      const latestMilk = animal.milkProduction?.[0];
      const milk = latestMilk ? latestMilk.totalYield || 0 : 0;
      const fat = latestMilk ? latestMilk.fatPercentage || 4.0 : 4.0;
      const detectedStage = detectStageFromAnimal(animal);

      setSpecies(sp);
      setFeedStage(detectedStage);
      setTargetWeight(wt);
      setDailyMilkYield(milk);
      setMilkFatPercentage(fat);
      setAnimalGroup(`${animal.tagId} (${animal.name || animal.breed})`);
      setPlanName(`Custom Ration for ${animal.tagId}`);
      applyNrcToFields(sp, detectedStage, wt, milk, fat);
    }
  };

  const isPoultry = species === 'poultry';

  const requirements = useMemo(() => {
    const dmiVal = Math.max(0, Number(reqDMI) || 0);
    const cpPctVal = Math.max(0, Number(reqCP) || 0);
    const meVal = Math.max(0, Number(reqME) || 0);
    const minVal = Math.max(0, Number(reqMineral) || 0);
    const saltVal = Math.max(0, Number(reqSalt) || 0);
    const cpGrams = Math.round(dmiVal * 1000 * (cpPctVal / 100));

    return {
      dmi: dmiVal,
      cpGrams,
      cpPercentage: cpPctVal,
      meRaw: meVal,
      meUnit: reqMEUnit,
      mineralPct: minVal,
      saltPct: saltVal,
      meMJ:
        reqMEUnit === 'kcal/day'
          ? Number((meVal * 0.004184).toFixed(1))
          : reqMEUnit === 'MJ/day'
          ? meVal
          : reqMEUnit === 'MJ/kg'
          ? Number((meVal * dmiVal).toFixed(1))
          : Number((meVal * 0.004184 * dmiVal).toFixed(1)),
    };
  }, [reqDMI, reqCP, reqME, reqMEUnit, reqMineral, reqSalt]);

  const formulatedTotals = useMemo(() => {
    let freshKg = 0;
    let totalDM = 0;
    let totalCPKg = 0;
    let totalEnergyMJ = 0;
    let totalCost = 0;
    let mineralKg = 0;
    let saltKg = 0;

    // First pass for total fresh weight (needed for poultry share %)
    selectedIngredients.forEach((item) => {
      freshKg += Number(item.quantityKg) || 0;
    });

    const breakdown = selectedIngredients.map((item) => {
      const qty = Number(item.quantityKg) || 0;
      const costPerKg = Number(item.costPerKg) || 0;
      const dmPct = Number(item.dryMatter ?? 90);

      const lowerName = (item.name || '').toLowerCase();
      const lowerCat = (item.category || '').toLowerCase();
      const isSalt =
        lowerName.includes('salt') || lowerName.includes('nacl') || lowerName.includes('lobon');
      const isMineral =
        lowerCat.includes('mineral') ||
        lowerName.includes('mineral') ||
        lowerName.includes('calcium') ||
        lowerName.includes('dcp') ||
        lowerName.includes('limestone') ||
        lowerName.includes('oyster') ||
        lowerName.includes('premix') ||
        lowerName.includes('shell') ||
        lowerName.includes('chuna');
      const isSaltOrMineral = isSalt || isMineral;

      const cpPct = isSaltOrMineral ? 0 : Number(item.crudeProtein ?? 0);
      const meVal = isSaltOrMineral ? 0 : Number(item.metabolizableEnergy ?? 0);

      // For poultry: As-Fed basis (no DM calculation); For cattle/ruminants: Dry Matter basis
      const itemDM = isPoultry ? qty : qty * (dmPct / 100);
      const itemCP = isSaltOrMineral ? 0 : itemDM * (cpPct / 100);
      const itemME = isSaltOrMineral ? 0 : itemDM * meVal;
      const itemKcal = isSaltOrMineral ? 0 : Math.round(itemME * 239.006);
      const itemCost = qty * costPerKg;
      const sharePct = freshKg > 0 ? Number(((qty / freshKg) * 100).toFixed(1)) : 0;

      if (isSalt) {
        saltKg += qty;
      } else if (isMineral) {
        mineralKg += qty;
      }

      totalDM += itemDM;
      totalCPKg += itemCP;
      totalEnergyMJ += itemME;
      totalCost += itemCost;

      return {
        ...item,
        isSaltOrMineral,
        sharePct,
        itemDM: Number(itemDM.toFixed(2)),
        itemCPKg: Number(itemCP.toFixed(3)),
        itemME: Number(itemME.toFixed(1)),
        itemKcal,
        itemCost: Number(itemCost.toFixed(2)),
      };
    });

    const basisWeight = isPoultry ? freshKg : totalDM;
    const crudeProteinPercentage =
      basisWeight > 0 ? Number(((totalCPKg / basisWeight) * 100).toFixed(2)) : 0;
    const energyDensityME =
      basisWeight > 0 ? Number((totalEnergyMJ / basisWeight).toFixed(2)) : 0;
    const energyDensityKcal = Math.round(energyDensityME * 239.006);
    const mineralPercentage =
      freshKg > 0 ? Number(((mineralKg / freshKg) * 100).toFixed(2)) : 0;
    const saltPercentage =
      freshKg > 0 ? Number(((saltKg / freshKg) * 100).toFixed(2)) : 0;
    const costPerKgFeed = freshKg > 0 ? Number((totalCost / freshKg).toFixed(2)) : 0;

    // Farmer's daily fed quantity from this 100 kg batch
    const fedKg = Math.max(0, Number(dailyFedKg) || 0);
    const fedScale = freshKg > 0 ? fedKg / freshKg : 0;

    const breakdownWithToday = breakdown.map((item) => {
      const qty = Number(item.quantityKg) || 0;
      const itemCostRaw = qty * (Number(item.costPerKg) || 0);
      return {
        ...item,
        todayKg: Number((qty * fedScale).toFixed(3)),
        todayGrams: Math.round(qty * fedScale * 1000),
        todayCost: Number((itemCostRaw * fedScale).toFixed(2)),
      };
    });

    const fedDM = Number((totalDM * fedScale).toFixed(2));
    const fedCPGrams = Math.round(totalCPKg * fedScale * 1000);
    const fedEnergyMJ = Number((totalEnergyMJ * fedScale).toFixed(1));
    const fedEnergyKcal = Math.round(totalEnergyMJ * fedScale * 239.006);
    const fedCost = Number((totalCost * fedScale).toFixed(2));
    const costPerLiter =
      dailyMilkYield > 0 ? Number((fedCost / dailyMilkYield).toFixed(2)) : 0;

    return {
      breakdown: breakdownWithToday,
      freshKg: Number(freshKg.toFixed(2)),
      fedKg: Number(fedKg.toFixed(2)),
      batchDM: Number(totalDM.toFixed(2)),
      batchEnergyKcal: Math.round(totalEnergyMJ * 239.006),
      batchCost: Number(totalCost.toFixed(2)),
      totalDM: fedDM,
      totalCPGrams: fedCPGrams,
      crudeProteinPercentage,
      totalEnergyMJ: fedEnergyMJ,
      totalEnergyKcal: fedEnergyKcal,
      energyDensityME,
      energyDensityKcal,
      mineralPercentage,
      saltPercentage,
      costPerKgFeed,
      totalCost: fedCost,
      costPerLiter,
    };
  }, [selectedIngredients, dailyMilkYield, isPoultry, dailyFedKg]);

  const dmiRatio = requirements.dmi > 0 ? (formulatedTotals.totalDM / requirements.dmi) * 100 : 100;
  const cpRatio =
    requirements.cpPercentage > 0
      ? (formulatedTotals.crudeProteinPercentage / requirements.cpPercentage) * 100
      : 100;
  const meRatio =
    requirements.meRaw > 0
      ? reqMEUnit === 'kcal/day'
        ? (formulatedTotals.totalEnergyKcal / requirements.meRaw) * 100
        : reqMEUnit === 'kcal/kg'
        ? (formulatedTotals.energyDensityKcal / requirements.meRaw) * 100
        : reqMEUnit === 'MJ/day'
        ? (formulatedTotals.totalEnergyMJ / requirements.meRaw) * 100
        : (formulatedTotals.energyDensityME / requirements.meRaw) * 100
      : 100;
  const mineralRatio =
    requirements.mineralPct > 0
      ? (formulatedTotals.mineralPercentage / requirements.mineralPct) * 100
      : 100;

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

  const handleNormalizeTo100Kg = () => {
    const total = selectedIngredients.reduce((s, i) => s + (Number(i.quantityKg) || 0), 0);
    if (total <= 0) return;
    const factor = 100 / total;
    setSelectedIngredients(
      selectedIngredients.map((item) => ({
        ...item,
        quantityKg: Number(((Number(item.quantityKg) || 0) * factor).toFixed(2)),
      }))
    );
  };

  const handleUpdateInclusionLimit = (index, field, value) => {
    const updated = [...selectedIngredients];
    updated[index] = {
      ...updated[index],
      [field]: value === '' ? '' : Math.max(0, Math.min(100, Number(value))),
    };
    setSelectedIngredients(updated);
  };

  const handleAutoOptimize = () => {
    const targetMEKcalPerKg =
      reqMEUnit === 'kcal/kg'
        ? Number(reqME) || 3000
        : reqMEUnit === 'MJ/kg'
        ? Math.round((Number(reqME) || 12.5) * 239.006)
        : requirements.dmi > 0
        ? Math.round((requirements.meMJ * 239.006) / requirements.dmi)
        : 2800;

    const opt = optimizePoultryRation({
      ingredients: selectedIngredients,
      batchSize: 100,
      targetCP: requirements.cpPercentage || 20,
      targetME: targetMEKcalPerKg,
      targetMineral: requirements.mineralPct || 0,
      targetSalt: requirements.saltPct || 0,
      feedStage,
      species,
    });

    setOptimizationResult(opt);

    if (opt.success && opt.weights) {
      setSelectedIngredients((prev) =>
        prev.map((item) => ({
          ...item,
          quantityKg: opt.weights[item._id] ?? item.quantityKg,
        }))
      );
    }
  };

  const handleAddIngredientFromInventory = (invItem) => {
    if (selectedIngredients.some((i) => i._id === invItem._id)) {
      alert(`"${invItem.name}" is already included in your formulation.`);
      return;
    }
    const limits = getDefaultInclusionLimits(invItem, species, feedStage);
    setSelectedIngredients([
      ...selectedIngredients,
      {
        _id: invItem._id,
        name: invItem.name,
        category: invItem.category,
        quantityKg: 1,
        costPerKg: invItem.costPerKg,
        dryMatter: invItem.nutritionalValues?.dryMatter ?? 90,
        crudeProtein: invItem.nutritionalValues?.crudeProtein ?? 0,
        metabolizableEnergy: invItem.nutritionalValues?.metabolizableEnergy ?? 0,
        calcium: invItem.nutritionalValues?.calcium ?? 0,
        phosphorus: invItem.nutritionalValues?.phosphorus ?? 0,
        minPct: limits.minPct,
        maxPct: limits.maxPct,
      },
    ]);
  };

  const handleSaveRationPlan = async (e, saveAsNew = false) => {
    if (e && e.preventDefault) e.preventDefault();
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

      const isUpdating = Boolean(editingPlanId && !saveAsNew);
      const res = isUpdating
        ? await api.put(`/rations/${editingPlanId}`, payload)
        : await api.post('/rations', payload);

      if (res.data.success) {
        setSaveSuccess(isUpdating ? 'Ration plan updated!' : 'Ration plan saved successfully!');
        if (isUpdating) {
          setSavedRations((prev) =>
            prev.map((p) => (p._id === editingPlanId ? res.data.data : p))
          );
        } else {
          setSavedRations((prev) => [res.data.data, ...prev]);
          setEditingPlanId(res.data.data._id);
        }
        setTimeout(() => {
          setIsSaveModalOpen(false);
          setSaveSuccess('');
        }, 1000);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save ration plan');
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePlan = async (planId, name) => {
    if (!window.confirm(`Are you sure you want to delete saved plan "${name}"?`)) return;
    try {
      const res = await api.delete(`/rations/${planId}`);
      if (res.data.success) {
        setSavedRations((prev) => prev.filter((p) => p._id !== planId));
        if (editingPlanId === planId) setEditingPlanId(null);
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete ration plan');
    }
  };

  const handleLoadPlan = (plan) => {
    setEditingPlanId(plan._id);
    setPlanName(plan.name);
    setPlanNotes(plan.notes || '');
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
            dryMatter: invMatch?.nutritionalValues?.dryMatter ?? 90,
            crudeProtein: invMatch?.nutritionalValues?.crudeProtein ?? 0,
            metabolizableEnergy: invMatch?.nutritionalValues?.metabolizableEnergy ?? 0,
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

      {/* Step 1: Animal Specifications & Editable Requirements */}
      <div className="bg-white rounded-sm border border-slate-200 p-4 shadow-xs space-y-3.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-2.5">
          <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
            <Activity className="w-3.5 h-3.5 text-emerald-600" />
            <span>Step 1: Registered Animal &amp; Nutritional Requirements</span>
          </h2>

          <button
            type="button"
            onClick={() => applyNrcToFields()}
            className="text-[11px] font-mono font-semibold px-2.5 py-1 rounded-sm bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition cursor-pointer self-start sm:self-auto"
          >
            ↻ Auto-Fill NRC Values
          </button>
        </div>

        {/* Registered Animal Dropdown + Specs + Feed Stage */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
          <div className="sm:col-span-2">
            <label className="block font-semibold text-slate-700 mb-1">
              Registered Animal / Batch ({animals.length})
            </label>
            <select
              value={selectedAnimalId}
              onChange={(e) => handleAnimalSelect(e.target.value)}
              className="w-full px-2.5 py-1.5 font-medium"
            >
              <option value="">-- Custom / Manual Target --</option>
              {animals.map((a) => {
                const isBatch = a.trackingMode === 'batch' || a.species === 'poultry';
                const live = Math.max(0, (a.quantity || 1) - (a.mortalityCount || 0));
                return (
                  <option key={a._id} value={a._id}>
                    {a.tagId} — {a.name || a.breed || a.species} [
                    {a.species.toUpperCase()}
                    {isBatch ? ` • ${live} birds` : ''} • {a.weight}kg]
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">Species</label>
            <select
              value={species}
              onChange={(e) => {
                const sp = e.target.value;
                const defaultStage = getDefaultStageForSpecies(sp);
                setSpecies(sp);
                setFeedStage(defaultStage);
                applyNrcToFields(sp, defaultStage, targetWeight, dailyMilkYield, milkFatPercentage);
              }}
              className="w-full px-2.5 py-1.5 font-medium"
            >
              <option value="cow">Dairy Cow / Cattle</option>
              <option value="goat">Dairy Goat</option>
              <option value="buffalo">Buffalo</option>
              <option value="sheep">Sheep</option>
              <option value="poultry">Poultry (Batch)</option>
            </select>
          </div>

          <div>
            <label className="block font-semibold text-emerald-700 mb-1">
              Feed Stage (NRC)
            </label>
            <select
              value={feedStage}
              onChange={(e) => {
                const st = e.target.value;
                setFeedStage(st);
                applyNrcToFields(species, st, targetWeight, dailyMilkYield, milkFatPercentage);
              }}
              className="w-full px-2.5 py-1.5 font-semibold border-emerald-300 bg-emerald-50/40 text-emerald-900"
            >
              {(FEED_STAGES[species] || FEED_STAGES.cow).map((st) => (
                <option key={st.id} value={st.id}>
                  {st.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              {species === 'poultry' ? 'Avg Bird Wt (kg)' : 'Body Weight (kg)'}
            </label>
            <input
              type="number"
              step="0.1"
              min="0.1"
              value={targetWeight}
              onChange={(e) => {
                const wt = Number(e.target.value);
                setTargetWeight(wt);
                applyNrcToFields(species, feedStage, wt, dailyMilkYield, milkFatPercentage);
              }}
              className="w-full px-2.5 py-1.5 font-mono font-semibold"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-600 mb-1">
              {species === 'poultry' ? 'Egg / Milk Ref' : 'Daily Milk (L)'}
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={dailyMilkYield}
              onChange={(e) => {
                const m = Number(e.target.value);
                setDailyMilkYield(m);
                applyNrcToFields(species, feedStage, targetWeight, m, milkFatPercentage);
              }}
              className="w-full px-2.5 py-1.5 font-mono font-semibold"
            />
          </div>
        </div>

        {/* Editable Target Requirement Inputs */}
        <div className="pt-2 border-t border-slate-100">
          <span className="block text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500 mb-2">
            {isPoultry
              ? 'Poultry Requirement Inputs (CP %, ME, Mineral % & Salt % — As-Fed Basis)'
              : 'Ruminant Requirement Inputs (Target DMI, CP % & ME — Dry Matter Basis)'}
          </span>

          {isPoultry ? (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-sm bg-emerald-50/70 border border-emerald-200 text-xs">
                <label className="text-[10px] font-mono uppercase text-emerald-800 font-bold block mb-1">
                  Required Crude Protein (CP %)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={reqCP}
                  onChange={(e) => setReqCP(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono font-bold text-emerald-900"
                />
                <span className="text-[10px] font-mono text-emerald-700 block mt-1">
                  NRC Starter: 23% • Grower: 21% • Finisher: 19%
                </span>
              </div>

              <div className="p-3 rounded-sm bg-sky-50/70 border border-sky-200 text-xs">
                <label className="text-[10px] font-mono uppercase text-sky-800 font-bold block mb-1">
                  Required Energy (ME)
                </label>
                <div className="flex items-stretch">
                  <input
                    type="number"
                    step="10"
                    min="0"
                    value={reqME}
                    onChange={(e) => setReqME(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono font-bold text-sky-900 rounded-r-none border-r-0"
                  />
                  <select
                    value={reqMEUnit}
                    onChange={(e) => setReqMEUnit(e.target.value)}
                    className="px-2 py-1.5 font-mono text-xs bg-white rounded-l-none shrink-0"
                  >
                    <option value="kcal/kg">kcal/kg</option>
                    <option value="MJ/kg">MJ/kg</option>
                  </select>
                </div>
                <span className="text-[10px] font-mono text-sky-700 block mt-1">
                  NRC Broiler: 3000–3200 kcal/kg • Layer: 2800
                </span>
              </div>

              <div className="p-3 rounded-sm bg-amber-50/70 border border-amber-200 text-xs">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[10px] font-mono uppercase text-amber-800 font-bold block mb-1">
                      Mineral (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      min="0"
                      max="100"
                      value={reqMineral}
                      onChange={(e) => setReqMineral(e.target.value)}
                      className="w-full px-2 py-1.5 font-mono font-bold text-amber-900"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-mono uppercase text-amber-800 font-bold block mb-1">
                      Salt (%)
                    </label>
                    <input
                      type="number"
                      step="0.05"
                      min="0"
                      max="10"
                      value={reqSalt}
                      onChange={(e) => setReqSalt(e.target.value)}
                      className="w-full px-2 py-1.5 font-mono font-bold text-amber-900"
                    />
                  </div>
                </div>
                <span className="text-[10px] font-mono text-amber-700 block mt-1">
                  Premix / DCP / Ca + Common Salt
                </span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-sm bg-slate-50 border border-slate-200 text-xs">
                <label className="text-[10px] font-mono uppercase text-slate-600 font-bold block mb-1">
                  Required Dry Matter (DMI kg/day)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  value={reqDMI}
                  onChange={(e) => setReqDMI(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono font-bold text-slate-900"
                />
                <span className="text-[10px] font-mono text-slate-500 block mt-1">
                  ~{targetWeight > 0 ? ((Number(reqDMI) / targetWeight) * 100).toFixed(1) : 0}% of body weight
                </span>
              </div>

              <div className="p-3 rounded-sm bg-emerald-50/70 border border-emerald-200 text-xs">
                <label className="text-[10px] font-mono uppercase text-emerald-800 font-bold block mb-1">
                  Required Crude Protein (CP %)
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0"
                  max="100"
                  value={reqCP}
                  onChange={(e) => setReqCP(e.target.value)}
                  className="w-full px-2.5 py-1.5 font-mono font-bold text-emerald-900"
                />
                <span className="text-[10px] font-mono text-emerald-700 block mt-1">
                  ≈ {requirements.cpGrams}g CP/day at {reqDMI || 0} kg DMI
                </span>
              </div>

              <div className="p-3 rounded-sm bg-sky-50/70 border border-sky-200 text-xs">
                <label className="text-[10px] font-mono uppercase text-sky-800 font-bold block mb-1">
                  Required Energy (ME)
                </label>
                <div className="flex items-stretch">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={reqME}
                    onChange={(e) => setReqME(e.target.value)}
                    className="w-full px-2.5 py-1.5 font-mono font-bold text-sky-900 rounded-r-none border-r-0"
                  />
                  <select
                    value={reqMEUnit}
                    onChange={(e) => setReqMEUnit(e.target.value)}
                    className="px-2 py-1.5 font-mono text-xs bg-white rounded-l-none shrink-0"
                  >
                    <option value="kcal/day">kcal/day</option>
                    <option value="kcal/kg">kcal/kg</option>
                    <option value="MJ/day">MJ/day</option>
                    <option value="MJ/kg">MJ/kg</option>
                  </select>
                </div>
                <span className="text-[10px] font-mono text-sky-700 block mt-1">
                  ≈ {requirements.meMJ} MJ/day total daily ME
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Step 2: Ingredient Allocation */}
      <div className="bg-white rounded-sm border border-slate-200 p-4 shadow-xs space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-2.5">
          <div>
            <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-emerald-600" />
              <span>Step 2: 100 kg Feed Batch Formulation</span>
            </h2>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Formulate your mix for a 100 kg batch, then set how many kg/day you feed from it below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleAutoOptimize}
              disabled={selectedIngredients.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold transition cursor-pointer shadow-xs"
              title="Run Least-Cost Linear Programming (LP) optimization for 100 kg batch"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Auto-Optimize (Least-Cost)</span>
            </button>

            <span
              className={`px-2.5 py-1 rounded-sm text-[11px] font-mono font-bold border ${
                Math.abs(formulatedTotals.freshKg - 100) <= 0.05
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : formulatedTotals.freshKg < 100
                  ? 'bg-amber-50 text-amber-800 border-amber-200'
                  : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              Batch: {formulatedTotals.freshKg} / 100 kg
            </span>

            {formulatedTotals.freshKg > 0 && Math.abs(formulatedTotals.freshKg - 100) > 0.05 && (
              <button
                type="button"
                onClick={handleNormalizeTo100Kg}
                className="px-2.5 py-1 rounded-sm bg-slate-800 hover:bg-slate-900 text-white text-[11px] font-semibold transition cursor-pointer"
                title="Scale all ingredient quantities proportionally to total 100 kg"
              >
                Normalize to 100 kg
              </button>
            )}

            <button
              type="button"
              onClick={() => window.print()}
              className="no-print inline-flex items-center gap-1 px-2.5 py-1 rounded-sm bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 text-[11px] font-semibold transition cursor-pointer"
              title="Print or save Ration Mixing Sheet as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-slate-600" />
              <span>Print / PDF</span>
            </button>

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
        </div>

        {/* Least-Cost Optimization Feedback & Warnings */}
        {optimizationResult && (
          <div
            className={`p-3 rounded-sm border text-xs space-y-2 ${
              optimizationResult.status === 'optimal' && optimizationResult.warnings?.length === 0
                ? 'bg-emerald-50/80 border-emerald-200 text-emerald-900'
                : optimizationResult.status === 'relaxed'
                ? 'bg-sky-50/80 border-sky-200 text-sky-900'
                : 'bg-amber-50/80 border-amber-200 text-amber-900'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm text-[10px] font-mono font-bold uppercase bg-white border border-current/20">
                  <Sparkles className="w-3 h-3" />
                  {optimizationResult.status === 'optimal'
                    ? 'OPTIMAL LEAST-COST'
                    : optimizationResult.status === 'relaxed'
                    ? 'BALANCED (±2–5% TOLERANCE)'
                    : 'CLOSEST FIT (GOAL PROGRAMMING)'}
                </span>
                {optimizationResult.achieved && (
                  <span className="font-mono text-[11px] font-semibold">
                    ৳{optimizationResult.achieved.costPerKg}/kg • CP {optimizationResult.achieved.cpPct}% • ME{' '}
                    {optimizationResult.achieved.meKcalPerKg} kcal/kg
                    {optimizationResult.achieved.caPRatio
                      ? ` • Ca:P ${optimizationResult.achieved.caPRatio}:1`
                      : ''}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOptimizationResult(null)}
                className="p-0.5 rounded-sm hover:bg-black/5 cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {optimizationResult.warnings && optimizationResult.warnings.length > 0 && (
              <div className="space-y-1 pt-1 border-t border-black/10">
                {optimizationResult.warnings.map((w, idx) => (
                  <div key={idx} className="flex items-start gap-1.5 text-[11px]">
                    {w.severity === 'info' ? (
                      <Info className="w-3.5 h-3.5 text-sky-600 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                    )}
                    <span>
                      <strong>{w.nutrient}:</strong> {w.message}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        <div className="overflow-x-auto border border-slate-200 rounded-sm">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold text-[11px] tracking-wider uppercase">
              <tr>
                <th className="py-2 px-3">Ingredient</th>
                <th className="py-2 px-3">Category</th>
                <th className="py-2 px-3 text-center">Min–Max (%)</th>
                <th className="py-2 px-3 text-center w-32">Mix (kg / 100 kg)</th>
                <th className="py-2 px-3 text-right">Cost/kg</th>
                <th className="py-2 px-3 text-right">
                  {isPoultry ? 'Share (%)' : 'DM (kg)'}
                </th>
                <th className="py-2 px-3 text-right">CP (kg)</th>
                <th className="py-2 px-3 text-right">ME (kcal)</th>
                <th className="py-2 px-3 text-right">Cost (৳)</th>
                <th className="py-2 px-3 text-center w-12">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {selectedIngredients.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-6 text-center text-slate-500">
                    No ingredients added yet. Select an ingredient from the dropdown above.
                  </td>
                </tr>
              ) : (
                formulatedTotals.breakdown.map((item, index) => (
                  <tr key={item._id || index} className="hover:bg-slate-50/80">
                    <td className="py-2 px-3 font-bold text-slate-900">{item.name}</td>
                    <td className="py-2 px-3 text-slate-500 text-[11px]">{item.category}</td>
                    <td className="py-2 px-3 text-center">
                      <div className="inline-flex items-center gap-1 font-mono text-[11px]">
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={item.minPct ?? 0}
                          onChange={(e) => handleUpdateInclusionLimit(index, 'minPct', e.target.value)}
                          className="w-12 px-1 py-0.5 text-center border border-slate-200 rounded-sm bg-slate-50"
                          title="Minimum inclusion %"
                        />
                        <span className="text-slate-400">–</span>
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          value={item.maxPct ?? 100}
                          onChange={(e) => handleUpdateInclusionLimit(index, 'maxPct', e.target.value)}
                          className="w-12 px-1 py-0.5 text-center border border-slate-200 rounded-sm bg-slate-50"
                          title="Maximum inclusion %"
                        />
                      </div>
                    </td>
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
                      {isPoultry ? `${item.sharePct}%` : item.itemDM}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-emerald-700">
                      {item.isSaltOrMineral ? (
                        <span className="text-slate-400">0</span>
                      ) : (
                        item.itemCPKg
                      )}
                    </td>
                    <td className="py-2 px-3 text-right font-mono font-semibold text-sky-700">
                      {item.isSaltOrMineral ? (
                        <span className="text-slate-400">0</span>
                      ) : (
                        item.itemKcal.toLocaleString()
                      )}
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
                  <td className="py-2.5 px-3 font-sans" colSpan={3}>
                    Batch Mix Total (Target 100 kg):
                  </td>
                  <td className="py-2.5 px-3 text-center text-emerald-800">
                    {formulatedTotals.freshKg} kg
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    ৳{formulatedTotals.costPerKgFeed}/kg
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    {isPoultry ? '100%' : `${formulatedTotals.batchDM} kg`}
                  </td>
                  <td className="py-2.5 px-3 text-right text-emerald-700">
                    {formulatedTotals.crudeProteinPercentage}%
                  </td>
                  <td className="py-2.5 px-3 text-right text-sky-700">
                    {isPoultry
                      ? `${formulatedTotals.energyDensityKcal} kcal/kg`
                      : `${formulatedTotals.batchEnergyKcal.toLocaleString()} kcal`}
                  </td>
                  <td className="py-2.5 px-3 text-right font-black text-emerald-700">
                    ৳{formulatedTotals.batchCost}
                  </td>
                  <td className="py-2.5 px-3" />
                </tr>
              </tfoot>
            )}
          </table>
        </div>

        {/* Daily Feeding Amount from this 100 kg Batch */}
        <div className="p-3.5 rounded-sm bg-emerald-50/70 border border-emerald-200 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <label className="block text-[10px] font-mono font-bold uppercase text-emerald-900 mb-1">
                {isPoultry
                  ? 'Daily Feed Intake from Batch (kg/day)'
                  : 'Daily Fed to Animal from Batch (kg/day)'}
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={dailyFedKg}
                  onChange={(e) => setDailyFedKg(e.target.value)}
                  className="w-28 px-2.5 py-1.5 font-mono font-extrabold text-sm text-emerald-950 bg-white border border-emerald-300 rounded-sm"
                />
                <span className="text-xs font-mono font-semibold text-emerald-800">kg/day</span>
                {!isPoultry && formulatedTotals.batchDM > 0 && formulatedTotals.freshKg > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      const dmRatioOfBatch = formulatedTotals.batchDM / formulatedTotals.freshKg;
                      if (dmRatioOfBatch > 0) {
                        setDailyFedKg(String(Number((requirements.dmi / dmRatioOfBatch).toFixed(2))));
                      }
                    }}
                    className="px-2.5 py-1.5 rounded-sm bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[11px] font-semibold transition cursor-pointer"
                    title="Auto-calculate fresh kg/day needed from this batch to match Required DMI"
                  >
                    Match Req. DMI
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            {!isPoultry && (
              <span className="px-2.5 py-1 rounded-sm bg-white border border-emerald-200 text-slate-700">
                Daily DM: <strong className="text-slate-900">{formulatedTotals.totalDM} kg</strong>
              </span>
            )}
            <span className="px-2.5 py-1 rounded-sm bg-white border border-emerald-200 text-slate-700">
              Daily CP: <strong className="text-emerald-700">{formulatedTotals.totalCPGrams} g</strong>
            </span>
            <span className="px-2.5 py-1 rounded-sm bg-white border border-emerald-200 text-slate-700">
              Daily ME:{' '}
              <strong className="text-sky-700">
                {formulatedTotals.totalEnergyKcal.toLocaleString()} kcal
              </strong>
            </span>
            <span className="px-2.5 py-1 rounded-sm bg-emerald-700 text-white font-bold">
              Daily Cost: ৳{formulatedTotals.totalCost}
            </span>
          </div>
        </div>

        {/* Today's Required Ingredient Quantities (Scaled from 100 kg Batch) */}
        {selectedIngredients.length > 0 && formulatedTotals.freshKg > 0 && (
          <div className="p-3.5 rounded-sm bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-[11px] font-mono font-bold uppercase tracking-wider text-slate-800">
                Today&apos;s Required Ingredients (for {formulatedTotals.fedKg} kg fed)
              </h3>
              <span className="text-[11px] font-mono text-slate-500">
                Auto-scaled from {formulatedTotals.freshKg} kg batch
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
              {formulatedTotals.breakdown.map((item, idx) => (
                <div
                  key={item._id || idx}
                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-sm bg-white border border-slate-200 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-slate-900 truncate">{item.name}</p>
                    <p className="text-[10px] font-mono text-slate-500">
                      {item.sharePct}% of batch • ৳{item.todayCost}
                    </p>
                  </div>
                  <div className="text-right font-mono shrink-0">
                    {item.todayKg >= 1 ? (
                      <>
                        <p className="font-extrabold text-emerald-700">
                          {item.todayKg.toFixed(2)} kg
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {item.todayGrams.toLocaleString()} g
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="font-extrabold text-emerald-700">
                          {item.todayGrams.toLocaleString()} g
                        </p>
                        <p className="text-[10px] text-slate-400">
                          {item.todayKg.toFixed(3)} kg
                        </p>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Step 3: Adequacy Comparison */}
      <div className="bg-white rounded-sm border border-slate-200 p-4 shadow-xs space-y-3.5">
        <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider flex items-center gap-2 border-b border-slate-200 pb-2.5">
          <Scale className="w-3.5 h-3.5 text-emerald-600" />
          <span>
            {isPoultry
              ? 'Step 3: Poultry Ration Adequacy (CP %, ME & Mineral / Salt)'
              : 'Step 3: Nutritional Adequacy vs. Standard Requirement (DM Basis)'}
          </span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {/* Card 1: For Cattle -> DMI; For Poultry -> Mineral & Salt */}
          {isPoultry ? (
            <div className="p-3.5 rounded-sm border border-slate-200 bg-slate-50/60 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-xs text-slate-800">Mineral &amp; Salt (%)</span>
                {getAdequacyBadge(mineralRatio)}
              </div>
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-slate-500">Formulated Mineral:</span>
                <span className="font-mono font-extrabold text-base text-amber-700">
                  {formulatedTotals.mineralPercentage}%
                </span>
              </div>
              <div className="flex items-baseline justify-between text-xs text-slate-500">
                <span>Req Mineral / Salt:</span>
                <span className="font-mono font-semibold">
                  {requirements.mineralPct}% / Salt: {formulatedTotals.saltPercentage}% (Req {requirements.saltPct}%)
                </span>
              </div>
              <div className="w-full bg-slate-200 rounded-xs h-2 overflow-hidden">
                <div
                  className={`h-2 rounded-xs transition-all duration-300 ${
                    mineralRatio < 95 ? 'bg-amber-500' : mineralRatio > 115 ? 'bg-blue-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.min(mineralRatio, 100)}%` }}
                />
              </div>
            </div>
          ) : (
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
          )}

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
                {requirements.cpPercentage}%
                {!isPoultry ? ` (${requirements.cpGrams}g)` : ''}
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
                {reqMEUnit === 'kcal/day'
                  ? `${formulatedTotals.totalEnergyKcal.toLocaleString()} kcal`
                  : reqMEUnit === 'MJ/day'
                  ? `${formulatedTotals.totalEnergyMJ} MJ`
                  : reqMEUnit === 'MJ/kg'
                  ? `${formulatedTotals.energyDensityME} MJ/kg`
                  : `${formulatedTotals.energyDensityKcal} kcal/kg`}
              </span>
            </div>
            <div className="flex items-baseline justify-between text-xs text-slate-500">
              <span>Required:</span>
              <span className="font-mono font-semibold">
                {reqMEUnit === 'kcal/day'
                  ? `${Number(requirements.meRaw || 0).toLocaleString()} kcal`
                  : `${requirements.meRaw} ${reqMEUnit === 'MJ/day' ? 'MJ' : reqMEUnit}`}
              </span>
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
              {isPoultry ? (
                <>
                  <div>
                    <span className="text-xl font-mono font-black">
                      ৳{formulatedTotals.totalCost}
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5">
                      for {formulatedTotals.fedKg} kg/day fed
                    </span>
                  </div>
                  <div className="border-l border-slate-700 pl-4">
                    <span className="text-xl font-mono font-black text-emerald-400">
                      ৳{formulatedTotals.costPerKgFeed}/kg
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5">
                      (৳{Math.round(formulatedTotals.costPerKgFeed * 50).toLocaleString()} / 50 kg bag)
                    </span>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="text-xl font-mono font-black">
                      ৳{formulatedTotals.totalCost}
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5">
                      daily cost ({formulatedTotals.fedKg} kg/day fed)
                    </span>
                  </div>
                  <div className="border-l border-slate-700 pl-4">
                    <span className="text-xl font-mono font-black text-sky-400">
                      ৳{formulatedTotals.costPerKgFeed}/kg
                    </span>
                    <span className="text-xs text-slate-400 ml-1.5">batch rate</span>
                  </div>
                  {dailyMilkYield > 0 && (
                    <div className="border-l border-slate-700 pl-4">
                      <span className="text-xl font-mono font-black text-emerald-400">
                        ৳{formulatedTotals.costPerLiter}
                      </span>
                      <span className="text-xs text-slate-400 ml-1.5">feed cost / Liter milk</span>
                    </div>
                  )}
                </>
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

          <div className="flex flex-wrap justify-end gap-2 pt-3 border-t border-slate-200">
            <button
              type="button"
              onClick={() => setIsSaveModalOpen(false)}
              className="px-3.5 py-1.5 border border-slate-200 rounded-sm text-slate-700 hover:bg-slate-50 font-semibold transition cursor-pointer"
            >
              Cancel
            </button>
            {editingPlanId && (
              <button
                type="button"
                disabled={saving}
                onClick={(e) => handleSaveRationPlan(e, true)}
                className="px-3.5 py-1.5 border border-emerald-600 text-emerald-700 hover:bg-emerald-50 rounded-sm font-semibold transition cursor-pointer"
              >
                Save as New
              </button>
            )}
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-sm font-semibold border border-emerald-600 transition cursor-pointer"
            >
              {saving ? 'Saving...' : editingPlanId ? 'Update Plan' : 'Confirm & Save'}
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
                    {Math.round((Number(plan.calculatedNutrition?.metabolizableEnergyMJ) || 0) * 239.006).toLocaleString()} kcal • Cost: ৳{plan.totalCost}/d
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleLoadPlan(plan)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-sm bg-emerald-600 text-white font-semibold hover:bg-emerald-700 border border-emerald-600 transition cursor-pointer"
                    title="Load & Edit Plan"
                  >
                    <Edit2 className="w-3 h-3" />
                    <span>Load / Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeletePlan(plan._id, plan.name)}
                    className="p-1.5 rounded-sm bg-rose-50 hover:bg-rose-100 text-rose-600 border border-rose-200 transition cursor-pointer"
                    title="Delete Saved Plan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}
