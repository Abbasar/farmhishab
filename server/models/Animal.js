const mongoose = require('mongoose');

const vaccinationSchema = new mongoose.Schema({
  vaccineName: {
    type: String,
    required: [true, 'Vaccine name is required'],
    trim: true,
  },
  dateAdministered: {
    type: Date,
    default: Date.now,
  },
  nextDueDate: {
    type: Date,
  },
  administeredBy: {
    type: String,
    trim: true,
    default: 'Veterinarian',
  },
  batchNumber: {
    type: String,
    trim: true,
    default: '',
  },
  notes: {
    type: String,
    trim: true,
    default: '',
  },
});

const milkRecordSchema = new mongoose.Schema({
  date: {
    type: Date,
    default: Date.now,
    required: true,
  },
  morningYield: {
    type: Number,
    default: 0,
    min: 0,
  },
  eveningYield: {
    type: Number,
    default: 0,
    min: 0,
  },
  totalYield: {
    type: Number,
    required: true,
    min: 0,
  },
  fatPercentage: {
    type: Number,
    min: 0,
    default: 4.0,
  },
  notes: {
    type: String,
    trim: true,
    default: '',
  },
});

const animalSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tagId: {
      type: String,
      required: [true, 'Tag ID is required'],
      trim: true,
    },
    name: {
      type: String,
      trim: true,
      default: '',
    },
    species: {
      type: String,
      required: [true, 'Species is required'],
      enum: ['cow', 'buffalo', 'goat', 'sheep', 'poultry', 'other'],
      default: 'cow',
      lowercase: true,
    },
    breed: {
      type: String,
      trim: true,
      default: 'Crossbreed',
    },
    gender: {
      type: String,
      enum: ['female', 'male'],
      default: 'female',
    },
    ageMonths: {
      type: Number,
      required: [true, 'Age in months is required'],
      min: 0,
    },
    weight: {
      type: Number,
      required: [true, 'Weight in kg is required'],
      min: 0,
    },
    healthStatus: {
      type: String,
      enum: ['healthy', 'sick', 'under_treatment', 'quarantined', 'pregnant', 'lactating'],
      default: 'healthy',
    },
    stage: {
      type: String,
      enum: ['heifer', 'milking', 'dry', 'calf', 'bull', 'growing', 'laying', 'broiler', 'other'],
      default: 'milking',
    },
    vaccinationHistory: [vaccinationSchema],
    milkProduction: [milkRecordSchema],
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

// Compound index so tag IDs are unique per owner
animalSchema.index({ owner: 1, tagId: 1 }, { unique: true });

module.exports = mongoose.model('Animal', animalSchema);
