const RationPlan = require('../models/RationPlan');
const Inventory = require('../models/Inventory');

// Helper to calculate requirements based on animal specifications
const calculateAnimalRequirements = ({
  species = 'cow',
  targetWeight = 450,
  dailyMilkYield = 10,
  milkFatPercentage = 4.0,
}) => {
  const weight = Number(targetWeight) || 450;
  const milk = Number(dailyMilkYield) || 0;
  const fat = Number(milkFatPercentage) || 4.0;

  // 4% Fat Corrected Milk (FCM) = Milk * (0.4 + 0.15 * Fat%)
  const fcm = milk * (0.4 + 0.15 * fat);

  let requiredDMI = 0;
  let requiredCPGrams = 0;
  let requiredMEMJ = 0;

  if (species === 'goat' || species === 'sheep') {
    // Small ruminant formula
    requiredDMI = weight * 0.035 + 0.35 * milk;
    requiredCPGrams = weight * 1.5 + 85 * milk;
    requiredMEMJ = 0.45 * Math.pow(weight, 0.75) + 4.8 * milk;
  } else {
    // Cattle / Buffalo formula (NRC / ICAR dairy standards)
    // DMI: ~2.2% of body weight maintenance + ~0.33 kg DM per kg FCM
    requiredDMI = weight * 0.022 + 0.33 * fcm;

    // Crude Protein: Maintenance (0.9g/kg BW) + 88g CP per kg 4% FCM
    requiredCPGrams = weight * 0.9 + 88 * fcm;

    // ME (MJ): Maintenance 0.55 * BW^0.75 + 5.1 MJ per kg FCM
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

// Helper to compute formulated nutrition from ingredients array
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
      ingredient: item.ingredient || item._id,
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

  // Status checks: adequate, deficit, excess
  const getStatus = (val, target, tolerance = 0.05) => {
    if (!target) return 'adequate';
    const ratio = val / target;
    if (ratio < 1 - tolerance) return 'deficit';
    if (ratio > 1 + tolerance * 2) return 'excess';
    return 'adequate';
  };

  const dmiStatus = getStatus(totalDM, requirements.requiredDMI);
  const cpStatus = getStatus(totalCPGrams, requirements.requiredCPGrams);
  const meStatus = getStatus(totalEnergyMJ, requirements.requiredMEMJ);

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
        dmiStatus,
        cpStatus,
        meStatus,
      },
    },
  };
};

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
    const rations = await RationPlan.find({ owner: req.user.id })
      .populate('animalId', 'tagId name species breed weight')
      .sort({ updatedAt: -1 });

    res.status(200).json({
      success: true,
      count: rations.length,
      data: rations,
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
    const ration = await RationPlan.findOne({
      _id: req.params.id,
      owner: req.user.id,
    }).populate('animalId', 'tagId name species breed weight');

    if (!ration) {
      return res.status(404).json({
        success: false,
        message: 'Ration plan not found',
      });
    }

    res.status(200).json({
      success: true,
      data: ration,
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

    const ration = await RationPlan.create({
      owner: req.user.id,
      name,
      animalId: animalId || null,
      animalGroup: animalGroup || 'Lactating Cows',
      species,
      targetWeight: Number(targetWeight),
      dailyMilkYield: Number(dailyMilkYield),
      milkFatPercentage: Number(milkFatPercentage),
      selectedIngredients: formulation.selectedIngredients,
      totalCost: formulation.totalCost,
      calculatedNutrition: formulation.calculatedNutrition,
      notes: notes || '',
    });

    res.status(201).json({
      success: true,
      data: ration,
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
    let ration = await RationPlan.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!ration) {
      return res.status(404).json({
        success: false,
        message: 'Ration plan not found',
      });
    }

    const {
      name,
      animalId,
      animalGroup,
      species = ration.species,
      targetWeight = ration.targetWeight,
      dailyMilkYield = ration.dailyMilkYield,
      milkFatPercentage = ration.milkFatPercentage,
      selectedIngredients = ration.selectedIngredients,
      notes,
    } = req.body;

    const requirements = calculateAnimalRequirements({
      species,
      targetWeight,
      dailyMilkYield,
      milkFatPercentage,
    });

    const formulation = computeFormulation(selectedIngredients, requirements);

    ration.name = name || ration.name;
    ration.animalId = animalId !== undefined ? animalId : ration.animalId;
    ration.animalGroup = animalGroup || ration.animalGroup;
    ration.species = species;
    ration.targetWeight = Number(targetWeight);
    ration.dailyMilkYield = Number(dailyMilkYield);
    ration.milkFatPercentage = Number(milkFatPercentage);
    ration.selectedIngredients = formulation.selectedIngredients;
    ration.totalCost = formulation.totalCost;
    ration.calculatedNutrition = formulation.calculatedNutrition;
    ration.notes = notes !== undefined ? notes : ration.notes;

    await ration.save();

    res.status(200).json({
      success: true,
      data: ration,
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
    const ration = await RationPlan.findOneAndDelete({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!ration) {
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
