const mongoose = require('mongoose');

const nutritionalValuesSchema = new mongoose.Schema(
  {
    dryMatter: {
      type: Number, // Percentage (DM %)
      default: 90,
      min: 0,
      max: 100,
    },
    crudeProtein: {
      type: Number, // Percentage (CP %)
      required: [true, 'Crude Protein percentage is required'],
      min: 0,
      max: 100,
    },
    metabolizableEnergy: {
      type: Number, // ME in MJ/kg DM (or Mcal/kg)
      required: [true, 'Metabolizable Energy (ME MJ/kg) is required'],
      min: 0,
    },
    crudeFiber: {
      type: Number, // Percentage (CF %)
      default: 10,
      min: 0,
      max: 100,
    },
    calcium: {
      type: Number, // Percentage (Ca %)
      default: 0.5,
      min: 0,
      max: 100,
    },
    phosphorus: {
      type: Number, // Percentage (P %)
      default: 0.3,
      min: 0,
      max: 100,
    },
  },
  { _id: false }
);

const inventorySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Feed ingredient name is required'],
      trim: true,
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: [
        'Green Forage',
        'Dry Roughage',
        'Energy Grain',
        'Protein Cake/Meal',
        'Agro Byproduct',
        'Mineral & Vitamin',
        'Commercial Feed',
        'Other',
      ],
      default: 'Energy Grain',
    },
    stockQuantity: {
      type: Number,
      required: [true, 'Stock quantity is required'],
      min: 0,
      default: 0,
    },
    unit: {
      type: String,
      default: 'kg',
    },
    costPerKg: {
      type: Number,
      required: [true, 'Cost per kg is required'],
      min: 0,
    },
    minThreshold: {
      type: Number,
      default: 50, // Triggers alert when stock <= minThreshold
      min: 0,
    },
    nutritionalValues: {
      type: nutritionalValuesSchema,
      required: true,
    },
    supplier: {
      type: String,
      trim: true,
      default: '',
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

inventorySchema.index({ owner: 1, name: 1 }, { unique: true });

module.exports = mongoose.model('Inventory', inventorySchema);
