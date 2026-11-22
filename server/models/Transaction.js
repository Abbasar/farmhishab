const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      required: [true, 'Transaction type is required'],
      enum: ['income', 'expense'],
    },
    category: {
      type: String,
      required: [true, 'Transaction category is required'],
      enum: [
        'milk_sale',
        'animal_sale',
        'feed_purchase',
        'medicine_treatment',
        'veterinary_service',
        'labor_wages',
        'equipment_maintenance',
        'utility_bills',
        'other_income',
        'other_expense',
      ],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be greater than zero'],
    },
    date: {
      type: Date,
      required: [true, 'Date is required'],
      default: Date.now,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'bank_transfer', 'mobile_banking', 'check', 'credit'],
      default: 'cash',
    },
    relatedAnimal: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Animal',
      default: null,
    },
    reference: {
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

// Helpful index for financial filtering
transactionSchema.index({ owner: 1, date: -1 });
transactionSchema.index({ owner: 1, type: 1, date: -1 });

module.exports = mongoose.model('Transaction', transactionSchema);
