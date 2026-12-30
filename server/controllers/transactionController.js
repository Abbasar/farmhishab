const { getPool } = require('../config/db');
const { ensureDefaultCashbox } = require('./cashboxController');

function formatTransaction(row) {
  return {
    id: row.id,
    _id: String(row.id),
    owner: row.ownerId,
    type: row.type,
    category: row.category,
    amount: Number(row.amount),
    date: row.date,
    paymentMethod: row.paymentMethod,
    cashboxId: row.cashboxId ? String(row.cashboxId) : null,
    cashboxName: row.cashboxName || '',
    relatedAnimal: row.relatedAnimalId
      ? row.animalTagId
        ? {
            _id: String(row.relatedAnimalId),
            tagId: row.animalTagId,
            name: row.animalName,
            species: row.animalSpecies,
          }
        : String(row.relatedAnimalId)
      : null,
    farmId: row.farmId ? String(row.farmId) : null,
    farmName: row.farmName || '',
    farmType: row.farmType || '',
    reference: row.reference,
    notes: row.notes,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

// @desc    Get all transactions with filtering
// @route   GET /api/transactions
// @access  Private
exports.getTransactions = async (req, res, next) => {
  try {
    const pool = getPool();
    const { type, category, startDate, endDate, search, scope } = req.query;
    const isAllScope = scope === 'all';

    let sql = `
      SELECT t.*, a.tagId AS animalTagId, a.name AS animalName, a.species AS animalSpecies,
             c.name AS cashboxName, f.name AS farmName, f.farmType AS farmType
      FROM transactions t
      LEFT JOIN animals a ON t.relatedAnimalId = a.id
      LEFT JOIN cashboxes c ON t.cashboxId = c.id
      LEFT JOIN farms f ON t.farmId = f.id
      WHERE t.ownerId = ?
    `;
    const params = [req.user.id];

    if (!isAllScope && req.farmId) {
      sql += ' AND t.farmId = ?';
      params.push(req.farmId);
    }

    if (type && (type === 'income' || type === 'expense')) {
      sql += ' AND t.type = ?';
      params.push(type);
    }
    if (category && category !== 'all') {
      sql += ' AND t.category = ?';
      params.push(category);
    }
    if (startDate) {
      sql += ' AND t.date >= ?';
      params.push(new Date(startDate));
    }
    if (endDate) {
      const end = new Date(endDate);
      end.setHours(23, 59, 59, 999);
      sql += ' AND t.date <= ?';
      params.push(end);
    }
    if (search) {
      sql += ' AND (t.notes LIKE ? OR t.reference LIKE ?)';
      const like = `%${search}%`;
      params.push(like, like);
    }

    sql += ' ORDER BY t.date DESC, t.createdAt DESC';

    const [rows] = await pool.query(sql, params);
    const transactions = rows.map(formatTransaction);

    res.status(200).json({
      success: true,
      count: transactions.length,
      data: transactions,
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get single transaction
// @route   GET /api/transactions/:id
// @access  Private
exports.getTransactionById = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      `SELECT t.*, a.tagId AS animalTagId, a.name AS animalName, a.species AS animalSpecies
       FROM transactions t
       LEFT JOIN animals a ON t.relatedAnimalId = a.id
       WHERE t.id = ? AND t.ownerId = ?`,
      [req.params.id, req.user.id]
    );

    if (!rows.length) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    res.status(200).json({
      success: true,
      data: formatTransaction(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new financial transaction
// @route   POST /api/transactions
// @access  Private
exports.createTransaction = async (req, res, next) => {
  try {
    const pool = getPool();
    const {
      type,
      category,
      amount,
      date,
      paymentMethod,
      cashboxId,
      relatedAnimal,
      reference,
      notes,
    } = req.body;

    const boxes = await ensureDefaultCashbox(pool, req.user.id, req.farmId);
    let targetBoxId = cashboxId ? Number(cashboxId) : null;
    if (targetBoxId) {
      const owns = boxes.some((b) => Number(b.id) === targetBoxId);
      if (!owns) targetBoxId = null;
    }
    if (!targetBoxId) {
      const defBox = boxes.find((b) => b.isDefault) || boxes[0];
      targetBoxId = defBox ? defBox.id : null;
    }

    const numAmount = Number(amount) || 0;

    const [result] = await pool.query(
      `INSERT INTO transactions (ownerId, farmId, type, category, amount, date, paymentMethod, cashboxId, relatedAnimalId, reference, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        req.farmId || null,
        type,
        category,
        numAmount,
        date ? new Date(date) : new Date(),
        paymentMethod || 'cash',
        targetBoxId,
        relatedAnimal ? Number(relatedAnimal) : null,
        reference || '',
        notes || '',
      ]
    );

    if (targetBoxId && numAmount > 0) {
      const delta = type === 'income' ? numAmount : -numAmount;
      await pool.query('UPDATE cashboxes SET balance = balance + ? WHERE id = ? AND ownerId = ?', [
        delta,
        targetBoxId,
        req.user.id,
      ]);
    }

    const [rows] = await pool.query(
      `SELECT t.*, c.name AS cashboxName
       FROM transactions t
       LEFT JOIN cashboxes c ON t.cashboxId = c.id
       WHERE t.id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      data: formatTransaction(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update transaction
// @route   PUT /api/transactions/:id
// @access  Private
exports.updateTransaction = async (req, res, next) => {
  try {
    const pool = getPool();
    const [existingRows] = await pool.query(
      'SELECT * FROM transactions WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!existingRows.length) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    const existing = existingRows[0];
    const newType = req.body.type || existing.type;
    const newAmount = req.body.amount !== undefined ? Number(req.body.amount) : Number(existing.amount);
    const newCashboxId =
      req.body.cashboxId !== undefined
        ? req.body.cashboxId
          ? Number(req.body.cashboxId)
          : null
        : existing.cashboxId;

    // Reverse old cashbox impact
    if (existing.cashboxId) {
      const oldDelta = existing.type === 'income' ? -Number(existing.amount) : Number(existing.amount);
      await pool.query('UPDATE cashboxes SET balance = balance + ? WHERE id = ? AND ownerId = ?', [
        oldDelta,
        existing.cashboxId,
        req.user.id,
      ]);
    }

    await pool.query(
      `UPDATE transactions SET
        type = ?, category = ?, amount = ?, date = ?, paymentMethod = ?, cashboxId = ?, reference = ?, notes = ?
       WHERE id = ? AND ownerId = ?`,
      [
        newType,
        req.body.category || existing.category,
        newAmount,
        req.body.date ? new Date(req.body.date) : existing.date,
        req.body.paymentMethod || existing.paymentMethod,
        newCashboxId,
        req.body.reference !== undefined ? req.body.reference : existing.reference,
        req.body.notes !== undefined ? req.body.notes : existing.notes,
        req.params.id,
        req.user.id,
      ]
    );

    // Apply new cashbox impact
    if (newCashboxId) {
      const newDelta = newType === 'income' ? newAmount : -newAmount;
      await pool.query('UPDATE cashboxes SET balance = balance + ? WHERE id = ? AND ownerId = ?', [
        newDelta,
        newCashboxId,
        req.user.id,
      ]);
    }

    const [rows] = await pool.query(
      `SELECT t.*, c.name AS cashboxName
       FROM transactions t
       LEFT JOIN cashboxes c ON t.cashboxId = c.id
       WHERE t.id = ?`,
      [req.params.id]
    );

    res.status(200).json({
      success: true,
      data: formatTransaction(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete transaction
// @route   DELETE /api/transactions/:id
// @access  Private
exports.deleteTransaction = async (req, res, next) => {
  try {
    const pool = getPool();
    const [existingRows] = await pool.query(
      'SELECT * FROM transactions WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (!existingRows.length) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

    const existing = existingRows[0];
    if (existing.cashboxId) {
      const reverseDelta = existing.type === 'income' ? -Number(existing.amount) : Number(existing.amount);
      await pool.query('UPDATE cashboxes SET balance = balance + ? WHERE id = ? AND ownerId = ?', [
        reverseDelta,
        existing.cashboxId,
        req.user.id,
      ]);
    }

    await pool.query(
      'DELETE FROM transactions WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    res.status(200).json({
      success: true,
      message: 'Transaction deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get financial ledger summary (totals, category split, balance)
// @route   GET /api/transactions/summary
// @access  Private
exports.getFinancialSummary = async (req, res, next) => {
  try {
    const pool = getPool();
    const isAllScope = req.query.scope === 'all';
    let sql = 'SELECT type, category, amount FROM transactions WHERE ownerId = ?';
    const params = [req.user.id];
    if (!isAllScope && req.farmId) {
      sql += ' AND farmId = ?';
      params.push(req.farmId);
    }
    const [rows] = await pool.query(sql, params);

    let totalIncome = 0;
    let totalExpense = 0;
    const categoryTotals = {};

    rows.forEach((tx) => {
      const amt = Number(tx.amount);
      if (tx.type === 'income') {
        totalIncome += amt;
      } else {
        totalExpense += amt;
      }

      if (!categoryTotals[tx.category]) {
        categoryTotals[tx.category] = {
          category: tx.category,
          type: tx.type,
          total: 0,
          count: 0,
        };
      }
      categoryTotals[tx.category].total += amt;
      categoryTotals[tx.category].count += 1;
    });

    const netBalance = totalIncome - totalExpense;

    res.status(200).json({
      success: true,
      data: {
        totalIncome: Number(totalIncome.toFixed(2)),
        totalExpense: Number(totalExpense.toFixed(2)),
        netBalance: Number(netBalance.toFixed(2)),
        categoryBreakdown: Object.values(categoryTotals),
        transactionCount: rows.length,
      },
    });
  } catch (error) {
    next(error);
  }
};
