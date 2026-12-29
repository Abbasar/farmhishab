const { getPool } = require('../config/db');

function formatInventory(row) {
  return {
    id: row.id,
    _id: String(row.id),
    owner: row.ownerId,
    name: row.name,
    category: row.category,
    stockQuantity: Number(row.stockQuantity),
    unit: row.unit,
    costPerKg: Number(row.costPerKg),
    minThreshold: Number(row.minThreshold),
    nutritionalValues: {
      dryMatter: Number(row.dryMatter),
      crudeProtein: Number(row.crudeProtein),
      metabolizableEnergy: Number(row.metabolizableEnergy),
      crudeFiber: Number(row.crudeFiber),
      calcium: Number(row.calcium),
      phosphorus: Number(row.phosphorus),
    },
    supplier: row.supplier,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// @desc    Get all feed and inventory items
// @route   GET /api/inventory
// @access  Private
exports.getInventory = async (req, res, next) => {
  try {
    const pool = getPool();
    const { category, lowStockOnly, search } = req.query;

    let sql = 'SELECT * FROM inventories WHERE ownerId = ?';
    const params = [req.user.id];

    if (category && category !== 'all') {
      sql += ' AND category = ?';
      params.push(category);
    }
    if (search) {
      sql += ' AND name LIKE ?';
      params.push(`%${search}%`);
    }
    if (lowStockOnly === 'true') {
      sql += ' AND stockQuantity <= minThreshold';
    }

    sql += ' ORDER BY name ASC';

    const [rows] = await pool.query(sql, params);
    const items = rows.map(formatInventory);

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
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM inventories WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    res.status(200).json({
      success: true,
      data: formatInventory(rows[0]),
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
    const pool = getPool();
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

    const cleanName = name.trim();
    const [existing] = await pool.query(
      'SELECT id FROM inventories WHERE ownerId = ? AND name = ?',
      [req.user.id, cleanName]
    );

    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: `Feed item "${name}" already exists in your inventory`,
      });
    }

    const [result] = await pool.query(
      `INSERT INTO inventories (
        ownerId, name, category, stockQuantity, unit, costPerKg, minThreshold,
        dryMatter, crudeProtein, metabolizableEnergy, crudeFiber, calcium, phosphorus,
        supplier, notes
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        cleanName,
        category || 'Energy Grain',
        Number(stockQuantity) || 0,
        unit || 'kg',
        Number(costPerKg) || 0,
        Number(minThreshold) || 50,
        Number(nutritionalValues?.dryMatter) || 90,
        Number(nutritionalValues?.crudeProtein) || 10,
        Number(nutritionalValues?.metabolizableEnergy) || 10,
        Number(nutritionalValues?.crudeFiber) || 5,
        Number(nutritionalValues?.calcium) || 0.1,
        Number(nutritionalValues?.phosphorus) || 0.1,
        supplier || '',
        notes || '',
      ]
    );

    const [rows] = await pool.query('SELECT * FROM inventories WHERE id = ?', [result.insertId]);

    res.status(201).json({
      success: true,
      data: formatInventory(rows[0]),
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
    const pool = getPool();
    const [existingRows] = await pool.query(
      'SELECT * FROM inventories WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!existingRows.length) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    const existing = existingRows[0];
    const nv = req.body.nutritionalValues || {};

    await pool.query(
      `UPDATE inventories SET
        name = ?, category = ?, stockQuantity = ?, unit = ?, costPerKg = ?, minThreshold = ?,
        dryMatter = ?, crudeProtein = ?, metabolizableEnergy = ?, crudeFiber = ?, calcium = ?, phosphorus = ?,
        supplier = ?, notes = ?
       WHERE id = ? AND ownerId = ?`,
      [
        req.body.name ? req.body.name.trim() : existing.name,
        req.body.category || existing.category,
        req.body.stockQuantity !== undefined ? Number(req.body.stockQuantity) : existing.stockQuantity,
        req.body.unit || existing.unit,
        req.body.costPerKg !== undefined ? Number(req.body.costPerKg) : existing.costPerKg,
        req.body.minThreshold !== undefined ? Number(req.body.minThreshold) : existing.minThreshold,
        nv.dryMatter !== undefined ? Number(nv.dryMatter) : existing.dryMatter,
        nv.crudeProtein !== undefined ? Number(nv.crudeProtein) : existing.crudeProtein,
        nv.metabolizableEnergy !== undefined ? Number(nv.metabolizableEnergy) : existing.metabolizableEnergy,
        nv.crudeFiber !== undefined ? Number(nv.crudeFiber) : existing.crudeFiber,
        nv.calcium !== undefined ? Number(nv.calcium) : existing.calcium,
        nv.phosphorus !== undefined ? Number(nv.phosphorus) : existing.phosphorus,
        req.body.supplier !== undefined ? req.body.supplier : existing.supplier,
        req.body.notes !== undefined ? req.body.notes : existing.notes,
        req.params.id,
        req.user.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM inventories WHERE id = ?', [req.params.id]);

    res.status(200).json({
      success: true,
      data: formatInventory(rows[0]),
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
    const pool = getPool();
    const [result] = await pool.query(
      'DELETE FROM inventories WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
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
    const pool = getPool();
    const { amount, action } = req.body;
    const [rows] = await pool.query(
      'SELECT * FROM inventories WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Inventory item not found',
      });
    }

    const item = rows[0];
    const delta = Number(amount);
    if (isNaN(delta) || delta <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid positive quantity',
      });
    }

    let newQty = Number(item.stockQuantity);
    if (action === 'deduct') {
      if (newQty < delta) {
        return res.status(400).json({
          success: false,
          message: `Cannot deduct ${delta} kg. Current stock is only ${newQty} kg`,
        });
      }
      newQty -= delta;
    } else {
      newQty += delta;
    }

    await pool.query('UPDATE inventories SET stockQuantity = ? WHERE id = ?', [newQty, item.id]);
    const [updated] = await pool.query('SELECT * FROM inventories WHERE id = ?', [item.id]);

    res.status(200).json({
      success: true,
      data: formatInventory(updated[0]),
      message: `Stock updated successfully. New quantity: ${newQty} ${item.unit}`,
    });
  } catch (error) {
    next(error);
  }
};
