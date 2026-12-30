import solver from 'javascript-lp-solver';

/**
 * Smart default inclusion limits (% of 100 kg batch) for poultry/farm ingredients
 * when the farmer hasn't manually overridden Min% / Max%.
 */
export function getDefaultInclusionLimits(item, species = 'poultry', feedStage = 'broiler_grower') {
  const n = (item.name || '').toLowerCase();
  const c = (item.category || '').toLowerCase();

  if (n.includes('salt') || n.includes('nacl') || n.includes('lobon')) {
    return { minPct: 0.25, maxPct: 0.5 };
  }
  if (n.includes('dcp') || n.includes('dicalcium') || n.includes('phosphate')) {
    return { minPct: 0.5, maxPct: 2.5 };
  }
  if (n.includes('limestone') || n.includes('oyster') || n.includes('shell') || n.includes('chuna')) {
    const isLayerPeak = feedStage === 'layer_peak';
    return { minPct: isLayerPeak ? 5.0 : 0.5, maxPct: isLayerPeak ? 9.5 : 2.5 };
  }
  if (n.includes('premix') || n.includes('vitamin')) {
    return { minPct: 0.1, maxPct: 0.5 };
  }
  if (c.includes('mineral')) {
    return { minPct: 0, maxPct: 4.0 };
  }
  if (n.includes('mustard') || n.includes('khoil') || n.includes('sesame')) {
    return { minPct: 0, maxPct: 10 };
  }
  if (n.includes('fish') || n.includes('shutki') || n.includes('meat')) {
    return { minPct: 0, maxPct: 8 };
  }
  if (n.includes('rice polish') || n.includes('kura') || n.includes('bran') || n.includes('bhushi')) {
    return { minPct: 0, maxPct: 20 };
  }
  if (n.includes('soybean') || n.includes('soya') || n.includes('gluten')) {
    return { minPct: 0, maxPct: 40 };
  }
  if (n.includes('maize') || n.includes('corn') || n.includes('vutta') || n.includes('wheat') || c.includes('energy')) {
    return { minPct: 0, maxPct: 75 };
  }
  if (species !== 'poultry' && (c.includes('forage') || c.includes('roughage'))) {
    return { minPct: 10, maxPct: 70 };
  }
  return { minPct: 0, maxPct: 100 };
}

function classifyIngredient(item) {
  const n = (item.name || '').toLowerCase();
  const c = (item.category || '').toLowerCase();
  const isSalt = n.includes('salt') || n.includes('nacl') || n.includes('lobon');
  const isMineral =
    !isSalt &&
    (c.includes('mineral') ||
      n.includes('mineral') ||
      n.includes('calcium') ||
      n.includes('dcp') ||
      n.includes('limestone') ||
      n.includes('oyster') ||
      n.includes('premix') ||
      n.includes('shell') ||
      n.includes('chuna'));
  return { isSalt, isMineral, isZeroNutrient: isSalt || isMineral };
}

function extractNutrients(item) {
  const { isSalt, isMineral, isZeroNutrient } = classifyIngredient(item);
  const cpPct = isZeroNutrient ? 0 : Math.max(0, Number(item.crudeProtein ?? 0));
  const meMJ = isZeroNutrient ? 0 : Math.max(0, Number(item.metabolizableEnergy ?? 0));
  const meKcal = Math.round(meMJ * 239.006);
  const caPct = Math.max(0, Number(item.calcium ?? 0));
  const pPct = Math.max(0, Number(item.phosphorus ?? 0));
  const cost = Math.max(0, Number(item.costPerKg ?? 0));
  return {
    isSalt,
    isMineral,
    isZeroNutrient,
    cpPct,
    meKcal,
    caPct,
    pPct,
    cost,
  };
}

/**
 * Builds and runs a standard LP model for a given set of nutrient bounds.
 */
function runStandardLP({
  items,
  batchSize,
  cpMin,
  cpMax,
  meMin,
  meMax,
  mineralMin,
  mineralMax,
  saltMin,
  saltMax,
  caPMinRatio,
  caPMaxRatio,
  enforceCaP,
}) {
  const constraints = {
    totalWeight: { equal: batchSize },
    cpTotal: { min: cpMin * batchSize, max: cpMax * batchSize },
    meTotal: { min: meMin * batchSize, max: meMax * batchSize },
  };

  const hasMineralSource = items.some((i) => i.nutrients.isMineral);
  const hasSaltSource = items.some((i) => i.nutrients.isSalt);

  if (hasMineralSource && mineralMax > 0) {
    constraints.mineralTotal = {
      min: (mineralMin / 100) * batchSize,
      max: (mineralMax / 100) * batchSize,
    };
  }
  if (hasSaltSource && saltMax > 0) {
    constraints.saltTotal = {
      min: (saltMin / 100) * batchSize,
      max: (saltMax / 100) * batchSize,
    };
  }

  if (enforceCaP) {
    // Ca - caPMinRatio * P >= 0  and  Ca - caPMaxRatio * P <= 0
    constraints.caPRatioLow = { min: 0 };
    constraints.caPRatioHigh = { max: 0 };
  }

  const variables = {};

  items.forEach((item) => {
    const varName = `ing_${item.idx}`;
    const minVarConstraint = `min_${item.idx}`;
    const maxVarConstraint = `max_${item.idx}`;

    constraints[minVarConstraint] = { min: item.minKg };
    constraints[maxVarConstraint] = { max: item.maxKg };

    const v = {
      cost: item.nutrients.cost,
      totalWeight: 1,
      cpTotal: item.nutrients.cpPct, // sum(x_i * cpPct_i) >= cpMin * batchSize
      meTotal: item.nutrients.meKcal, // sum(x_i * meKcal_i) >= meMin * batchSize
      [minVarConstraint]: 1,
      [maxVarConstraint]: 1,
    };

    if (constraints.mineralTotal) {
      v.mineralTotal = item.nutrients.isMineral ? 1 : 0;
    }
    if (constraints.saltTotal) {
      v.saltTotal = item.nutrients.isSalt ? 1 : 0;
    }
    if (enforceCaP) {
      v.caPRatioLow = item.nutrients.caPct - caPMinRatio * item.nutrients.pPct;
      v.caPRatioHigh = item.nutrients.caPct - caPMaxRatio * item.nutrients.pPct;
    }

    variables[varName] = v;
  });

  const model = {
    optimize: 'cost',
    opType: 'min',
    constraints,
    variables,
  };

  return solver.Solve(model);
}

/**
 * Goal Programming LP fallback:
 * Never fails as long as sum(minKg) <= batchSize <= sum(maxKg).
 * Minimizes weighted deviations from target nutrients + actual feed cost.
 */
function runGoalProgrammingLP({
  items,
  batchSize,
  targetCP,
  targetME,
  targetMineral,
  targetSalt,
}) {
  const constraints = {
    totalWeight: { equal: batchSize },
    cpGoal: { equal: targetCP * batchSize },
    meGoal: { equal: targetME * batchSize },
  };

  const hasMineralSource = items.some((i) => i.nutrients.isMineral);
  const hasSaltSource = items.some((i) => i.nutrients.isSalt);

  if (hasMineralSource && targetMineral > 0) {
    constraints.mineralGoal = { equal: (targetMineral / 100) * batchSize };
  }
  if (hasSaltSource && targetSalt > 0) {
    constraints.saltGoal = { equal: (targetSalt / 100) * batchSize };
  }

  const variables = {};

  items.forEach((item) => {
    const varName = `ing_${item.idx}`;
    const minVarConstraint = `min_${item.idx}`;
    const maxVarConstraint = `max_${item.idx}`;

    constraints[minVarConstraint] = { min: item.minKg };
    constraints[maxVarConstraint] = { max: item.maxKg };

    const v = {
      // Scale cost small relative to nutrient deviation penalties so nutrition wins first,
      // while still choosing cheapest ingredients among equally close nutritional fits
      penalty: item.nutrients.cost * 0.05,
      totalWeight: 1,
      cpGoal: item.nutrients.cpPct,
      meGoal: item.nutrients.meKcal,
      [minVarConstraint]: 1,
      [maxVarConstraint]: 1,
    };

    if (constraints.mineralGoal) {
      v.mineralGoal = item.nutrients.isMineral ? 1 : 0;
    }
    if (constraints.saltGoal) {
      v.saltGoal = item.nutrients.isSalt ? 1 : 0;
    }

    variables[varName] = v;
  });

  // Deviation variables:
  // cpGoal: sum(x_i * cp_i) + d_cp_under - d_cp_over = targetCP * batchSize
  variables.d_cp_under = { penalty: 500, cpGoal: 1 };
  variables.d_cp_over = { penalty: 300, cpGoal: -1 };

  // meGoal: sum(x_i * me_i) + d_me_under - d_me_over = targetME * batchSize (per 1 kcal/kg * 100kg)
  variables.d_me_under = { penalty: 3.0, meGoal: 1 };
  variables.d_me_over = { penalty: 1.5, meGoal: -1 };

  if (constraints.mineralGoal) {
    variables.d_min_under = { penalty: 400, mineralGoal: 1 };
    variables.d_min_over = { penalty: 250, mineralGoal: -1 };
  }
  if (constraints.saltGoal) {
    variables.d_salt_under = { penalty: 600, saltGoal: 1 };
    variables.d_salt_over = { penalty: 450, saltGoal: -1 };
  }

  const model = {
    optimize: 'penalty',
    opType: 'min',
    constraints,
    variables,
  };

  return solver.Solve(model);
}

/**
 * Practically rounds ingredient weights (0.01 kg for <2 kg, 0.1 kg otherwise)
 * and adjusts the primary energy/filler ingredient so the batch sum equals batchSize exactly.
 */
function roundAndBalanceBatch(items, rawWeights, batchSize) {
  const rounded = items.map((item) => {
    const raw = Math.max(0, rawWeights[item.idx] || 0);
    const precision = raw > 0 && raw < 2 ? 100 : 10;
    let val = Math.round(raw * precision) / precision;
    // Clamp within [minKg, maxKg]
    val = Math.max(item.minKg, Math.min(item.maxKg, val));
    return Number(val.toFixed(2));
  });

  const currentSum = rounded.reduce((s, v) => s + v, 0);
  let diff = Number((batchSize - currentSum).toFixed(2));

  if (Math.abs(diff) > 0.001) {
    // Pick primary filler/energy ingredient: largest non-mineral, non-salt ingredient with headroom
    const candidateIndices = items
      .map((item, i) => ({ item, i, val: rounded[i] }))
      .filter(({ item }) => !item.nutrients.isZeroNutrient)
      .sort((a, b) => b.val - a.val)
      .map((x) => x.i);

    for (const idx of candidateIndices) {
      if (Math.abs(diff) <= 0.001) break;
      const minKg = items[idx].minKg;
      const maxKg = items[idx].maxKg;
      const proposed = Number((rounded[idx] + diff).toFixed(2));
      if (proposed >= minKg && proposed <= maxKg) {
        rounded[idx] = proposed;
        diff = 0;
        break;
      } else if (diff > 0 && rounded[idx] < maxKg) {
        const add = Number(Math.min(diff, maxKg - rounded[idx]).toFixed(2));
        rounded[idx] = Number((rounded[idx] + add).toFixed(2));
        diff = Number((diff - add).toFixed(2));
      } else if (diff < 0 && rounded[idx] > minKg) {
        const sub = Number(Math.min(-diff, rounded[idx] - minKg).toFixed(2));
        rounded[idx] = Number((rounded[idx] - sub).toFixed(2));
        diff = Number((diff + sub).toFixed(2));
      }
    }
  }

  return rounded;
}

/**
 * Main Least-Cost Poultry Ration Optimizer
 */
export function optimizePoultryRation({
  ingredients,
  batchSize = 100,
  targetCP = 21,
  targetME = 3100,
  targetMineral = 2.2,
  targetSalt = 0.35,
  feedStage = 'broiler_grower',
  species = 'poultry',
}) {
  if (!ingredients || ingredients.length === 0) {
    return {
      success: false,
      status: 'empty',
      weights: {},
      warnings: [
        {
          nutrient: 'Ingredients',
          severity: 'error',
          message: 'Please add at least 2–3 feed ingredients (e.g. Maize, Soybean Meal, Rice Polish) before optimizing.',
        },
      ],
    };
  }

  const prepared = ingredients.map((item, idx) => {
    const defaults = getDefaultInclusionLimits(item, species, feedStage);
    const minPct = item.minPct !== undefined && item.minPct !== '' ? Math.max(0, Number(item.minPct)) : defaults.minPct;
    const maxPct =
      item.maxPct !== undefined && item.maxPct !== ''
        ? Math.min(100, Math.max(minPct, Number(item.maxPct)))
        : Math.max(minPct, defaults.maxPct);

    return {
      idx,
      raw: item,
      minKg: Number(((minPct / 100) * batchSize).toFixed(2)),
      maxKg: Number(((maxPct / 100) * batchSize).toFixed(2)),
      minPct,
      maxPct,
      nutrients: extractNutrients(item),
    };
  });

  // Safety check: ensure sum(minKg) <= batchSize <= sum(maxKg)
  const sumMin = prepared.reduce((s, i) => s + i.minKg, 0);
  const sumMax = prepared.reduce((s, i) => s + i.maxKg, 0);
  const extraWarnings = [];

  if (sumMin > batchSize + 0.01) {
    const scale = batchSize / sumMin;
    prepared.forEach((i) => {
      i.minKg = Number((i.minKg * scale).toFixed(2));
    });
    extraWarnings.push({
      nutrient: 'Inclusion Limits',
      severity: 'warning',
      message: `Total minimum limits (${sumMin.toFixed(1)} kg) exceeded ${batchSize} kg, so minimums were scaled down proportionally.`,
    });
  }
  if (sumMax < batchSize - 0.01) {
    const scale = batchSize / Math.max(sumMax, 0.01);
    prepared.forEach((i) => {
      i.maxKg = Number(Math.min(batchSize, i.maxKg * scale).toFixed(2));
    });
    extraWarnings.push({
      nutrient: 'Inclusion Limits',
      severity: 'warning',
      message: `Total maximum limits (${sumMax.toFixed(1)} kg) were below ${batchSize} kg, so maximums were widened to reach ${batchSize} kg.`,
    });
  }

  // Ca:P ratio bounds if ingredients actually have Ca and P data
  const totalPossibleCa = prepared.reduce((s, i) => s + i.nutrients.caPct * i.maxKg, 0);
  const totalPossibleP = prepared.reduce((s, i) => s + i.nutrients.pPct * i.maxKg, 0);
  const canCheckCaP = totalPossibleCa > 0 && totalPossibleP > 0;
  const isLayerPeak = feedStage === 'layer_peak';
  const caPMinRatio = isLayerPeak ? 5.5 : 1.5;
  const caPMaxRatio = isLayerPeak ? 10.0 : 2.5;

  // Stage 1: Strict LP (within tight practical band)
  let status = 'optimal';
  let result = runStandardLP({
    items: prepared,
    batchSize,
    cpMin: targetCP,
    cpMax: targetCP + 1.5,
    meMin: targetME - 40,
    meMax: targetME + 80,
    mineralMin: Math.max(0, targetMineral * 0.85),
    mineralMax: targetMineral * 1.15,
    saltMin: Math.max(0, targetSalt * 0.85),
    saltMax: targetSalt * 1.15,
    caPMinRatio,
    caPMaxRatio,
    enforceCaP: canCheckCaP,
  });

  // Stage 2a: Relax ±2.5% tolerance (and drop strict Ca:P if needed)
  if (!result || !result.feasible) {
    status = 'relaxed';
    result = runStandardLP({
      items: prepared,
      batchSize,
      cpMin: targetCP * 0.975,
      cpMax: targetCP * 1.05,
      meMin: targetME * 0.975,
      meMax: targetME * 1.03,
      mineralMin: Math.max(0, targetMineral * 0.75),
      mineralMax: targetMineral * 1.25,
      saltMin: Math.max(0, targetSalt * 0.75),
      saltMax: targetSalt * 1.25,
      caPMinRatio: isLayerPeak ? 4.5 : 1.2,
      caPMaxRatio: isLayerPeak ? 11.0 : 3.0,
      enforceCaP: false,
    });
  }

  // Stage 2b: Relax ±5% tolerance
  if (!result || !result.feasible) {
    status = 'relaxed';
    result = runStandardLP({
      items: prepared,
      batchSize,
      cpMin: targetCP * 0.95,
      cpMax: targetCP * 1.08,
      meMin: targetME * 0.95,
      meMax: targetME * 1.05,
      mineralMin: Math.max(0, targetMineral * 0.6),
      mineralMax: targetMineral * 1.4,
      saltMin: Math.max(0, targetSalt * 0.6),
      saltMax: targetSalt * 1.4,
      caPMinRatio: 1.0,
      caPMaxRatio: 12.0,
      enforceCaP: false,
    });
  }

  // Stage 3: Goal Programming LP fallback (guaranteed closest balanced ration)
  if (!result || !result.feasible) {
    status = 'goal_programming';
    result = runGoalProgrammingLP({
      items: prepared,
      batchSize,
      targetCP,
      targetME,
      targetMineral,
      targetSalt,
    });
  }

  // Extract raw weights
  const rawWeights = {};
  if (result && result.feasible) {
    prepared.forEach((item) => {
      rawWeights[item.idx] = Number(result[`ing_${item.idx}`] || 0);
    });
  } else {
    // Ultimate safety net: proportional midpoint
    const midSum = prepared.reduce((s, i) => s + (i.minKg + i.maxKg) / 2, 0) || 1;
    prepared.forEach((item) => {
      rawWeights[item.idx] = (((item.minKg + item.maxKg) / 2) / midSum) * batchSize;
    });
    status = 'goal_programming';
  }

  const balancedArray = roundAndBalanceBatch(prepared, rawWeights, batchSize);

  const weightsById = {};
  let totalCP = 0;
  let totalME = 0;
  let totalMineralKg = 0;
  let totalSaltKg = 0;
  let totalCa = 0;
  let totalP = 0;
  let batchCost = 0;

  prepared.forEach((item, idx) => {
    const kg = balancedArray[idx];
    weightsById[item.raw._id] = kg;
    totalCP += kg * item.nutrients.cpPct;
    totalME += kg * item.nutrients.meKcal;
    if (item.nutrients.isMineral) totalMineralKg += kg;
    if (item.nutrients.isSalt) totalSaltKg += kg;
    totalCa += kg * item.nutrients.caPct;
    totalP += kg * item.nutrients.pPct;
    batchCost += kg * item.nutrients.cost;
  });

  const cpPct = Number((totalCP / batchSize).toFixed(2));
  const meKcalPerKg = Math.round(totalME / batchSize);
  const mineralPct = Number(((totalMineralKg / batchSize) * 100).toFixed(2));
  const saltPct = Number(((totalSaltKg / batchSize) * 100).toFixed(2));
  const caPct = Number((totalCa / batchSize).toFixed(2));
  const pPct = Number((totalP / batchSize).toFixed(2));
  const caPRatio = pPct > 0 ? Number((caPct / pPct).toFixed(2)) : null;

  // Build clear, farmer-friendly warnings for any nutrient outside target range
  const warnings = [...extraWarnings];

  if (cpPct < targetCP - 0.5) {
    warnings.push({
      nutrient: 'Crude Protein (CP %)',
      severity: 'warning',
      message: `CP is ${cpPct}% (target ${targetCP}%). Available protein meals or their Max % limits are too tight — try adding Soybean Meal / Fish Meal or raising their Max %.`,
    });
  } else if (cpPct > targetCP + 2.0) {
    warnings.push({
      nutrient: 'Crude Protein (CP %)',
      severity: 'info',
      message: `CP is ${cpPct}% (slightly above target ${targetCP}%) to meet energy or minimum ingredient limits.`,
    });
  }

  if (meKcalPerKg < targetME - 80) {
    warnings.push({
      nutrient: 'Metabolizable Energy (ME)',
      severity: 'warning',
      message: `ME is ${meKcalPerKg} kcal/kg (target ${targetME} kcal/kg). Add more high-energy grain (Maize) or oil, or reduce low-energy bran/husk.`,
    });
  } else if (meKcalPerKg > targetME + 120) {
    warnings.push({
      nutrient: 'Metabolizable Energy (ME)',
      severity: 'info',
      message: `ME is ${meKcalPerKg} kcal/kg (slightly above target ${targetME} kcal/kg) due to minimum grain/protein requirements.`,
    });
  }

  if (targetMineral > 0 && mineralPct < targetMineral * 0.8) {
    warnings.push({
      nutrient: 'Mineral %',
      severity: 'warning',
      message: `Mineral is ${mineralPct}% (target ${targetMineral}%). Add DCP / Limestone or increase their Max % limit.`,
    });
  }

  if (targetSalt > 0 && saltPct < targetSalt * 0.8) {
    warnings.push({
      nutrient: 'Salt %',
      severity: 'warning',
      message: `Salt is ${saltPct}% (target ${targetSalt}%). Add Common Salt to your formulation.`,
    });
  }

  if (canCheckCaP && caPRatio !== null && (caPRatio < caPMinRatio || caPRatio > caPMaxRatio)) {
    warnings.push({
      nutrient: 'Ca:P Ratio',
      severity: 'info',
      message: `Ca:P ratio is ${caPRatio}:1 (ideal ${caPMinRatio}–${caPMaxRatio}:1). Adjust Limestone vs. DCP inclusion if needed.`,
    });
  }

  return {
    success: true,
    status,
    weights: weightsById,
    achieved: {
      cpPct,
      meKcalPerKg,
      mineralPct,
      saltPct,
      caPct,
      pPct,
      caPRatio,
      costPerKg: Number((batchCost / batchSize).toFixed(2)),
      batchCost: Number(batchCost.toFixed(2)),
    },
    warnings,
  };
}
