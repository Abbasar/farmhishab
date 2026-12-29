const { getPool } = require('../config/db');

const calculateAnimalRequirements = ({
  species = 'cow',
  targetWeight = 450,
  dailyMilkYield = 10,
  milkFatPercentage = 4.0,
}) => {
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
    const metabolicWeight = Math.pow(weight, 0.75);
    requiredMEMJ = 0.55 * metabolicWeight + 5.1 * fcm;
  }

  const requiredCPPercentage =
    requiredDMI > 0 ? (requiredCPGrams / (requiredDMI * 1000)) * 100 : 0;

  return {
    requiredDMI: Number(requiredDMI.toFixed(2)),
    requiredCPGrams: Math.round(requiredCPGrams),
    requiredCPPercentage: Number(requiredCPPercentage.toFixed(1)),
    requiredMEMJ: Number(requiredMEMJ.toFixed(1)),
  };
};

const computeFormulation = (selectedIngredients, requirements) => {
  let totalDM = 0;
  let totalCPKg = 0;
  let totalEnergyMJ = 0;
  let totalCost = 0;

  const enrichedIngredients = selectedIngredients.map((item) => {
    const qty = Number(item.quantityKg) || 0;
    const costPerKg = Number(item.costPerKg) || 0;
    const dmPct = Number(item.dryMatter ?? item.nutritionalValues?.dryMatter) || 90;
    const cpPct = Number(item.crudeProtein ?? item.nutritionalValues?.crudeProtein) || 10;
    const meVal = Number(item.metabolizableEnergy ?? item.nutritionalValues?.metabolizableEnergy) || 10;

    const dryMatterKg = qty * (dmPct / 100);
    const crudeProteinKg = dryMatterKg * (cpPct / 100);
    const energyMJ = dryMatterKg * meVal;
    const subtotalCost = qty * costPerKg;

    totalDM += dryMatterKg;
    totalCPKg += crudeProteinKg;
    totalEnergyMJ += energyMJ;
    totalCost += subtotalCost;

    return {
      ingredient: item.ingredient || item._id || null,
      name: item.name,
      category: item.category || '',
      quantityKg: qty,
      costPerKg,
      subtotalCost: Number(subtotalCost.toFixed(2)),
      dryMatterKg: Number(dryMatterKg.toFixed(2)),
      crudeProteinKg: Number(crudeProteinKg.toFixed(3)),
      energyMJ: Number(energyMJ.toFixed(2)),
    };
  });

  const totalCPGrams = totalCPKg * 1000;
  const crudeProteinPercentage =
    totalDM > 0 ? Number(((totalCPKg / totalDM) * 100).toFixed(2)) : 0;
  const energyDensityME =
    totalDM > 0 ? Number((totalEnergyMJ / totalDM).toFixed(2)) : 0;

  const getStatus = (val, target, tolerance = 0.05) => {
    if (!target) return 'adequate';
    const ratio = val / target;
    if (ratio < 1 - tolerance) return 'deficit';
    if (ratio > 1 + tolerance * 2) return 'excess';
    return 'adequate';
  };

  return {
    selectedIngredients: enrichedIngredients,
    totalCost: Number(totalCost.toFixed(2)),
    calculatedNutrition: {
      dryMatterIntakeKg: Number(totalDM.toFixed(2)),
      crudeProteinKg: Number(totalCPKg.toFixed(2)),
      crudeProteinPercentage,
      metabolizableEnergyMJ: Number(totalEnergyMJ.toFixed(1)),
      energyDensityME,
      requirementComparison: {
        requiredDMI: requirements.requiredDMI,
        requiredCPGrams: requirements.requiredCPGrams,
        requiredCPPercentage: requirements.requiredCPPercentage,
        requiredMEMJ: requirements.requiredMEMJ,
        dmiStatus: getStatus(totalDM, requirements.requiredDMI),
        cpStatus: getStatus(totalCPGrams, requirements.requiredCPGrams),
        meStatus: getStatus(totalEnergyMJ, requirements.requiredMEMJ),
      },
    },
  };
};

function formatRation(row) {
  const selectedIngredients =
    typeof row.selectedIngredients === 'string'
      ? JSON.parse(row.selectedIngredients)
      : row.selectedIngredients;
  const calculatedNutrition =
    typeof row.calculatedNutrition === 'string'
      ? JSON.parse(row.calculatedNutrition)
      : row.calculatedNutrition;

  return {
    id: row.id,
    _id: String(row.id),
    owner: row.ownerId,
    name: row.name,
    animalId: row.animalId
      ? row.animalTagId
        ? {
            _id: String(row.animalId),
            tagId: row.animalTagId,
            name: row.animalName,
            species: row.animalSpecies,
            breed: row.animalBreed,
            weight: row.animalWeight,
          }
        : String(row.animalId)
      : null,
    animalGroup: row.animalGroup,
    species: row.species,
    targetWeight: Number(row.targetWeight),
    dailyMilkYield: Number(row.dailyMilkYield),
    milkFatPercentage: Number(row.milkFatPercentage),
    selectedIngredients,
    totalCost: Number(row.totalCost),
    calculatedNutrition,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// @desc    Live calculate ration nutrition without saving
// @route   POST /api/rations/calculate
// @access  Private
exports.calculateRation = async (req, res, next) => {
  try {
    const {
      species = 'cow',
      targetWeight = 450,
      dailyMilkYield = 10,
      milkFatPercentage = 4.0,
      ingredients = [],
    } = req.body;

    const requirements = calculateAnimalRequirements({
      species,
      targetWeight,
      dailyMilkYield,
      milkFatPercentage,
    });

    const result = computeFormulation(ingredients, requirements);

    res.status(200).json({
      success: true,
      data: {
        requirements,
        ...result,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get all saved ration plans
// @route   GET /api/rations
// @access  Private
exports.getRations = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      `SELECT r.*, a.tagId AS animalTagId, a.name AS animalName, a.species AS animalSpecies, a.breed AS animalBreed, a.weight AS animalWeight
       FROM ration_plans r
       LEFT JOIN animals a ON r.animalId = a.id
       WHERE r.ownerId = ?
       ORDER BY r.updatedAt DESC`,
      [req.user.id]
    );

    const formatted = rows.map(formatRation);
    res.status(200).json({
      success: true,
      count: formatted.length,
      data: formatted,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single ration plan
// @route   GET /api/rations/:id
// @access  Private
exports.getRationById = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      `SELECT r.*, a.tagId AS animalTagId, a.name AS animalName, a.species AS animalSpecies, a.breed AS animalBreed, a.weight AS animalWeight
       FROM ration_plans r
       LEFT JOIN animals a ON r.animalId = a.id
       WHERE r.id = ? AND r.ownerId = ?`,
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Ration plan not found',
      });
    }

    res.status(200).json({
      success: true,
      data: formatRation(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create and save ration plan
// @route   POST /api/rations
// @access  Private
exports.createRation = async (req, res, next) => {
  try {
    const pool = getPool();
    const {
      name,
      animalId,
      animalGroup,
      species = 'cow',
      targetWeight = 450,
      dailyMilkYield = 0,
      milkFatPercentage = 4.0,
      selectedIngredients = [],
      notes,
    } = req.body;

    const requirements = calculateAnimalRequirements({
      species,
      targetWeight,
      dailyMilkYield,
      milkFatPercentage,
    });

    const formulation = computeFormulation(selectedIngredients, requirements);

    const [result] = await pool.query(
      `INSERT INTO ration_plans (
        ownerId, name, animalId, animalGroup, species, targetWeight, dailyMilkYield,
        milkFatPercentage, selectedIngredients, totalCost, calculatedNutrition, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        name,
        animalId ? Number(animalId) : null,
        animalGroup || 'Lactating Cows',
        species,
        Number(targetWeight),
        Number(dailyMilkYield),
        Number(milkFatPercentage),
        JSON.stringify(formulation.selectedIngredients),
        formulation.totalCost,
        JSON.stringify(formulation.calculatedNutrition),
        notes || '',
      ]
    );

    const [rows] = await pool.query('SELECT * FROM ration_plans WHERE id = ?', [result.insertId]);
    res.status(201).json({
      success: true,
      data: formatRation(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update ration plan
// @route   PUT /api/rations/:id
// @access  Private
exports.updateRation = async (req, res, next) => {
  try {
    const pool = getPool();
    const [existingRows] = await pool.query(
      'SELECT * FROM ration_plans WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!existingRows.length) {
      return res.status(404).json({
        success: false,
        message: 'Ration plan not found',
      });
    }

    const existing = formatRation(existingRows[0]);
    const species = req.body.species || existing.species;
    const targetWeight = req.body.targetWeight !== undefined ? Number(req.body.targetWeight) : existing.targetWeight;
    const dailyMilkYield = req.body.dailyMilkYield !== undefined ? Number(req.body.dailyMilkYield) : existing.dailyMilkYield;
    const milkFatPercentage = req.body.milkFatPercentage !== undefined ? Number(req.body.milkFatPercentage) : existing.milkFatPercentage;
    const selectedIngredients = req.body.selectedIngredients || existing.selectedIngredients;

    const requirements = calculateAnimalRequirements({
      species,
      targetWeight,
      dailyMilkYield,
      milkFatPercentage,
    });

    const formulation = computeFormulation(selectedIngredients, requirements);

    await pool.query(
      `UPDATE ration_plans SET
        name = ?, animalId = ?, animalGroup = ?, species = ?, targetWeight = ?,
        dailyMilkYield = ?, milkFatPercentage = ?, selectedIngredients = ?,
        totalCost = ?, calculatedNutrition = ?, notes = ?
       WHERE id = ? AND ownerId = ?`,
      [
        req.body.name || existing.name,
        req.body.animalId !== undefined ? (req.body.animalId ? Number(req.body.animalId) : null) : existingRows[0].animalId,
        req.body.animalGroup || existing.animalGroup,
        species,
        targetWeight,
        dailyMilkYield,
        milkFatPercentage,
        JSON.stringify(formulation.selectedIngredients),
        formulation.totalCost,
        JSON.stringify(formulation.calculatedNutrition),
        req.body.notes !== undefined ? req.body.notes : existing.notes,
        req.params.id,
        req.user.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM ration_plans WHERE id = ?', [req.params.id]);
    res.status(200).json({
      success: true,
      data: formatRation(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete ration plan
// @route   DELETE /api/rations/:id
// @access  Private
exports.deleteRation = async (req, res, next) => {
  try {
    const pool = getPool();
    const [result] = await pool.query(
      'DELETE FROM ration_plans WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Ration plan not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Ration plan deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
