const bcrypt = require('bcryptjs');
const { getPool } = require('../config/db');

// @desc    Get all staff accounts belonging to the farm owner
// @route   GET /api/staff
// @access  Private (Farmer Owner)
exports.getStaff = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      `SELECT id, name, email, phone, staffRole, createdAt
       FROM users
       WHERE parentOwnerId = ?
       ORDER BY createdAt DESC`,
      [req.user.id]
    );
    res.status(200).json({
      success: true,
      data: rows.map((r) => ({ ...r, _id: String(r.id) })),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Create staff/manager/vet account under farm owner
// @route   POST /api/staff
// @access  Private (Owner only)
exports.createStaff = async (req, res, next) => {
  try {
    if (req.user.parentOwnerId) {
      return res.status(403).json({
        success: false,
        message: 'Only the primary farm owner can add staff accounts.',
      });
    }

    const { name, email, password, phone, staffRole } = req.body;
    if (!name || !email || !password || password.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Name, email, and password (min 6 chars) are required',
      });
    }

    const pool = getPool();
    const cleanEmail = email.trim().toLowerCase();
    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(400).json({ success: false, message: 'Email is already registered' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(password, salt);

    const [result] = await pool.query(
      `INSERT INTO users (name, farmName, email, password, phone, address, role, parentOwnerId, staffRole)
       VALUES (?, ?, ?, ?, ?, '', 'farmer', ?, ?)`,
      [
        name.trim(),
        req.user.farmName || 'Farm Staff',
        cleanEmail,
        hashed,
        phone || '',
        req.user.id,
        staffRole || 'manager',
      ]
    );

    const [rows] = await pool.query(
      'SELECT id, name, email, phone, staffRole, createdAt FROM users WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({
      success: true,
      data: { ...rows[0], _id: String(rows[0].id) },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Delete staff account
// @route   DELETE /api/staff/:id
// @access  Private (Owner only)
exports.deleteStaff = async (req, res, next) => {
  try {
    if (req.user.parentOwnerId) {
      return res.status(403).json({ success: false, message: 'Only farm owner can remove staff' });
    }
    const pool = getPool();
    const [result] = await pool.query(
      'DELETE FROM users WHERE id = ? AND parentOwnerId = ?',
      [req.params.id, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Staff member not found' });
    }
    res.status(200).json({ success: true, message: 'Staff member removed' });
  } catch (error) {
    next(error);
  }
};
