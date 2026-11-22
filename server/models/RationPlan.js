const mongoose = require('mongoose');

const rationIngredientSchema = new mongoose.Schema(
  {
    ingredient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
    },
    name: {
      type: String,
      required: true,
    },
    category: {
      type: String,
      default: '',
    },
    quantityKg: {
      type: Number,
      required: true,
      min: 0,
    },
    costPerKg: {
      type: Number,
      default: 0,
      min: 0,
    },
    subtotalCost: {
      type: Number,
      default: 0,
    },
    dryMatterKg: {
      type: Number,
      default: 0,
    },
    crudeProteinKg: {
      type: Number,
      default: 0,
    },
    energyMJ: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const calculatedNutritionSchema = new mongoose.Schema(
  {
    dryMatterIntakeKg: {
      type: Number,
      default: 0,
    },
    crudeProteinKg: {
      type: Number,
      default: 0,
    },
    crudeProteinPercentage: {
      type: Number,
      default: 0,
    },
    metabolizableEnergyMJ: {
      type: Number,
      default: 0,
    },
    energyDensityME: {
      type: Number, // MJ/kg DM
      default: 0,
    },
    calciumGrams: {
      type: Number,
      default: 0,
    },
    phosphorusGrams: {
      type: Number,
      default: 0,
    },
    requirementComparison: {
      requiredDMI: { type: Number, default: 0 },
      requiredCPGrams: { type: Number, default: 0 },
      requiredCPPercentage: { type: Number, default: 0 },
      requiredMEMJ: { type: Number, default: 0 },
      dmiStatus: { type: String, default: 'adequate' }, // deficit, balanced, excess
      cpStatus: { type: String, default: 'adequate' },
      meStatus: { type: String, default: 'adequate' },
    },
  },
  { _id: false }
);

const rationPlanSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Ration plan name is required'],
      trim: true,
    },
    animalId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Animal',
      default: null,
    },
    animalGroup: {
      type: String,
      trim: true,
      default: 'Lactating Cows',
    },
    species: {
      type: String,
      default: 'cow',
      enum: ['cow', 'buffalo', 'goat', 'sheep'],
    },
    targetWeight: {
      type: Number,
      required: [true, 'Target weight is required'],
      min: 1,
    },
    dailyMilkYield: {
      type: Number,
      default: 0,
      min: 0,
    },
    milkFatPercentage: {
      type: Number,
      default: 4.0,
      min: 0,
    },
    selectedIngredients: [rationIngredientSchema],
    totalCost: {
      type: Number,
      required: true,
      min: 0,
    },
    calculatedNutrition: {
      type: calculatedNutritionSchema,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      default: '',
    },
  },
  {
    timestamps: true,
  }
);

module.exports = mongoose.model('RationPlan', rationPlanSchema);
