const { getPool } = require('../config/db');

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
    const { type, category, startDate, endDate, search } = req.query;

    let sql = `
      SELECT t.*, a.tagId AS animalTagId, a.name AS animalName, a.species AS animalSpecies
      FROM transactions t
      LEFT JOIN animals a ON t.relatedAnimalId = a.id
      WHERE t.ownerId = ?
    `;
    const params = [req.user.id];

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
      relatedAnimal,
      reference,
      notes,
    } = req.body;

    const [result] = await pool.query(
      `INSERT INTO transactions (ownerId, type, category, amount, date, paymentMethod, relatedAnimalId, reference, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        type,
        category,
        Number(amount),
        date ? new Date(date) : new Date(),
        paymentMethod || 'cash',
        relatedAnimal ? Number(relatedAnimal) : null,
        reference || '',
        notes || '',
      ]
    );

    const [rows] = await pool.query('SELECT * FROM transactions WHERE id = ?', [result.insertId]);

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
    await pool.query(
      `UPDATE transactions SET
        type = ?, category = ?, amount = ?, date = ?, paymentMethod = ?, reference = ?, notes = ?
       WHERE id = ? AND ownerId = ?`,
      [
        req.body.type || existing.type,
        req.body.category || existing.category,
        req.body.amount !== undefined ? Number(req.body.amount) : existing.amount,
        req.body.date ? new Date(req.body.date) : existing.date,
        req.body.paymentMethod || existing.paymentMethod,
        req.body.reference !== undefined ? req.body.reference : existing.reference,
        req.body.notes !== undefined ? req.body.notes : existing.notes,
        req.params.id,
        req.user.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM transactions WHERE id = ?', [req.params.id]);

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
    const [result] = await pool.query(
      'DELETE FROM transactions WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );

    if (result.affectedRows === 0) {
      return res.status(404).json({
        success: false,
        message: 'Transaction not found',
      });
    }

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
    const [rows] = await pool.query(
      'SELECT type, category, amount FROM transactions WHERE ownerId = ?',
      [req.user.id]
    );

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
