const { getPool } = require('../config/db');

function formatCashbox(row) {
  return {
    id: row.id,
    _id: String(row.id),
    owner: row.ownerId,
    name: row.name,
    type: row.type,
    accountNumber: row.accountNumber || '',
    balance: Number(row.balance) || 0,
    isDefault: Boolean(row.isDefault),
    farmId: row.farmId ? String(row.farmId) : null,
    farmName: row.farmName || '',
    farmType: row.farmType || '',
    notes: row.notes || '',
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function ensureDefaultCashbox(pool, ownerId, farmId = null) {
  let sql = 'SELECT * FROM cashboxes WHERE ownerId = ?';
  const params = [ownerId];
  if (farmId) {
    sql += ' AND farmId = ?';
    params.push(farmId);
  }
  sql += ' ORDER BY isDefault DESC, id ASC';

  const [rows] = await pool.query(sql, params);
  if (rows.length > 0) {
    if (!rows.some((r) => r.isDefault)) {
      await pool.query('UPDATE cashboxes SET isDefault = 1 WHERE id = ?', [rows[0].id]);
      rows[0].isDefault = 1;
    }
    return rows;
  }

  const [res] = await pool.query(
    `INSERT INTO cashboxes (ownerId, farmId, name, type, accountNumber, balance, isDefault, notes)
     VALUES (?, ?, ?, 'cash', '', 0, 1, 'Default Farm Cashbox')`,
    [ownerId, farmId || null, 'Main Cashbox (নগদ ক্যাশ)']
  );
  const [created] = await pool.query('SELECT * FROM cashboxes WHERE id = ?', [res.insertId]);
  return created;
}

exports.ensureDefaultCashbox = ensureDefaultCashbox;

// @desc    Get all cashboxes / wallets for owner
// @route   GET /api/cashboxes
// @access  Private
exports.getCashboxes = async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot access farmer cashboxes. Sign up separately as a farmer.',
      });
    }
    const pool = getPool();
    if (req.query.scope === 'all') {
      await ensureDefaultCashbox(pool, req.user.id, req.farmId);
      const [rows] = await pool.query(
        `SELECT c.*, f.name AS farmName, f.farmType AS farmType
         FROM cashboxes c
         LEFT JOIN farms f ON c.farmId = f.id
         WHERE c.ownerId = ?
         ORDER BY c.farmId ASC, c.isDefault DESC, c.id ASC`,
        [req.user.id]
      );
      return res.status(200).json({
        success: true,
        data: rows.map(formatCashbox),
      });
    }
    const rows = await ensureDefaultCashbox(pool, req.user.id, req.farmId);
    res.status(200).json({
      success: true,
      data: rows.map(formatCashbox),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create new cashbox / wallet (bKash, Nagad, Bank, etc.)
// @route   POST /api/cashboxes
// @access  Private
exports.createCashbox = async (req, res, next) => {
  try {
    const pool = getPool();
    await ensureDefaultCashbox(pool, req.user.id, req.farmId);
    const { name, type, accountNumber, balance, isDefault, notes } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Cashbox name is required' });
    }

    if (isDefault) {
      if (req.farmId) {
        await pool.query('UPDATE cashboxes SET isDefault = 0 WHERE ownerId = ? AND farmId = ?', [
          req.user.id,
          req.farmId,
        ]);
      } else {
        await pool.query('UPDATE cashboxes SET isDefault = 0 WHERE ownerId = ?', [req.user.id]);
      }
    }

    const [result] = await pool.query(
      `INSERT INTO cashboxes (ownerId, farmId, name, type, accountNumber, balance, isDefault, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        req.farmId || null,
        name.trim(),
        type || 'mobile_banking',
        accountNumber || '',
        Number(balance) || 0,
        isDefault ? 1 : 0,
        notes || '',
      ]
    );

    const [rows] = await pool.query('SELECT * FROM cashboxes WHERE id = ?', [result.insertId]);
    res.status(201).json({
      success: true,
      data: formatCashbox(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update cashbox / wallet or set default
// @route   PUT /api/cashboxes/:id
// @access  Private
exports.updateCashbox = async (req, res, next) => {
  try {
    const pool = getPool();
    const [existingRows] = await pool.query(
      'SELECT * FROM cashboxes WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: 'Cashbox not found' });
    }

    const existing = existingRows[0];
    const { name, type, accountNumber, balance, isDefault, notes } = req.body;

    if (isDefault) {
      await pool.query('UPDATE cashboxes SET isDefault = 0 WHERE ownerId = ?', [req.user.id]);
    }

    await pool.query(
      `UPDATE cashboxes SET
        name = ?, type = ?, accountNumber = ?, balance = ?, isDefault = ?, notes = ?
       WHERE id = ? AND ownerId = ?`,
      [
        name !== undefined ? name.trim() : existing.name,
        type || existing.type,
        accountNumber !== undefined ? accountNumber : existing.accountNumber,
        balance !== undefined ? Number(balance) : existing.balance,
        isDefault !== undefined ? (isDefault ? 1 : 0) : existing.isDefault,
        notes !== undefined ? notes : existing.notes,
        req.params.id,
        req.user.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM cashboxes WHERE id = ?', [req.params.id]);
    res.status(200).json({
      success: true,
      data: formatCashbox(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete cashbox / wallet
// @route   DELETE /api/cashboxes/:id
// @access  Private
exports.deleteCashbox = async (req, res, next) => {
  try {
    const pool = getPool();
    const [allRows] = await pool.query(
      'SELECT * FROM cashboxes WHERE ownerId = ? ORDER BY id ASC',
      [req.user.id]
    );

    if (allRows.length <= 1) {
      return res.status(400).json({
        success: false,
        message: 'At least one Cashbox must remain on your farm.',
      });
    }

    const target = allRows.find((r) => String(r.id) === String(req.params.id));
    if (!target) {
      return res.status(404).json({ success: false, message: 'Cashbox not found' });
    }

    await pool.query('DELETE FROM cashboxes WHERE id = ? AND ownerId = ?', [
      req.params.id,
      req.user.id,
    ]);

    if (target.isDefault) {
      const nextDefault = allRows.find((r) => String(r.id) !== String(req.params.id));
      if (nextDefault) {
        await pool.query('UPDATE cashboxes SET isDefault = 1 WHERE id = ?', [nextDefault.id]);
      }
    }

    res.status(200).json({
      success: true,
      message: 'Cashbox deleted successfully',
    });
  } catch (error) {
    next(error);
  }
};
