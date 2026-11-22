const Inventory = require('../models/Inventory');

// @desc    Get all feed and inventory items
// @route   GET /api/inventory
// @access  Private
exports.getInventory = async (req, res, next) => {
  try {
    const { category, lowStockOnly, search } = req.query;
    let query = { owner: req.user.id };

    if (category && category !== 'all') {
      query.category = category;
    }

    if (search) {
      query.name = { $regex: search, $options: 'i' };
    }

    let items = await Inventory.find(query).sort({ name: 1 });

    if (lowStockOnly === 'true') {
      items = items.filter((item) => item.stockQuantity <= item.minThreshold);
    }

    res.status(200).json({
      success: true,
      count: items.length,
      data: items,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single feed item
// @route   GET /api/inventory/:id
// @access  Private
exports.getInventoryById = async (req, res, next) => {
  try {
    const item = await Inventory.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    res.status(200).json({
      success: true,
      data: item,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new feed inventory item
// @route   POST /api/inventory
// @access  Private
exports.createInventory = async (req, res, next) => {
  try {
    const {
      name,
      category,
      stockQuantity,
      unit,
      costPerKg,
      minThreshold,
      nutritionalValues,
      supplier,
      notes,
    } = req.body;

    const existing = await Inventory.findOne({
      owner: req.user.id,
      name: name.trim(),
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: `Feed item "${name}" already exists in your inventory`,
      });
    }

    const item = await Inventory.create({
      owner: req.user.id,
      name: name.trim(),
      category: category || 'Energy Grain',
      stockQuantity: Number(stockQuantity) || 0,
      unit: unit || 'kg',
      costPerKg: Number(costPerKg) || 0,
      minThreshold: Number(minThreshold) || 50,
      nutritionalValues: {
        dryMatter: Number(nutritionalValues?.dryMatter) || 90,
        crudeProtein: Number(nutritionalValues?.crudeProtein) || 10,
        metabolizableEnergy: Number(nutritionalValues?.metabolizableEnergy) || 10,
        crudeFiber: Number(nutritionalValues?.crudeFiber) || 5,
        calcium: Number(nutritionalValues?.calcium) || 0.1,
        phosphorus: Number(nutritionalValues?.phosphorus) || 0.1,
      },
      supplier: supplier || '',
      notes: notes || '',
    });

    res.status(201).json({
      success: true,
      data: item,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update feed inventory item
// @route   PUT /api/inventory/:id
// @access  Private
exports.updateInventory = async (req, res, next) => {
  try {
    let item = await Inventory.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    item = await Inventory.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    res.status(200).json({
      success: true,
      data: item,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete feed inventory item
// @route   DELETE /api/inventory/:id
// @access  Private
exports.deleteInventory = async (req, res, next) => {
  try {
    const item = await Inventory.findOneAndDelete({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    res.status(200).json({
      success: true,
      message: 'Feed item removed from inventory',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Adjust stock quantity (add or deduct)
// @route   PATCH /api/inventory/:id/stock
// @access  Private
exports.adjustStock = async (req, res, next) => {
  try {
    const { amount, action } = req.body; // action: 'add' or 'deduct'
    const item = await Inventory.findOne({
      _id: req.params.id,
      owner: req.user.id,
    });

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    const delta = Number(amount);
    if (isNaN(delta) || delta <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid positive quantity',
      });
    }

    if (action === 'deduct') {
      if (item.stockQuantity < delta) {
        return res.status(400).json({
          success: false,
          message: `Cannot deduct ${delta} kg. Current stock is only ${item.stockQuantity} kg`,
        });
      }
      item.stockQuantity -= delta;
    } else {
      item.stockQuantity += delta;
    }

    await item.save();

    res.status(200).json({
      success: true,
      data: item,
      message: `Stock updated successfully. New quantity: ${item.stockQuantity} ${item.unit}`,
    });
  } catch (error) {
    next(error);
  }
};
