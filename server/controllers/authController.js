const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { getPool, getJwtSecret } = require('../config/db');

const generateToken = (id) => {
  return jwt.sign({ id }, getJwtSecret(), { expiresIn: '30d' });
};

// @desc    Register a new farm owner
// @route   POST /api/auth/register
// @access  Public
exports.register = async (req, res, next) => {
  try {
    const { name, farmName, email, password, phone, address } = req.body;
    if (!name || !farmName || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide name, farmName, email, and password',
      });
    }

    const pool = getPool();
    const cleanEmail = email.trim().toLowerCase();

    const [existing] = await pool.query('SELECT id FROM users WHERE email = ?', [cleanEmail]);
    if (existing.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'A user with this email already exists',
      });
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const [countRows] = await pool.query('SELECT COUNT(*) AS cnt FROM users');
    const isFirstOrOwner =
      Number(countRows[0]?.cnt || 0) === 0 ||
      cleanEmail === 'abshihab333@gmail.com' ||
      cleanEmail === 'admin@farmhishab.com';
    const userRole = isFirstOrOwner ? 'admin' : 'farmer';

    const [result] = await pool.query(
      'INSERT INTO users (name, farmName, email, password, phone, address, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [name.trim(), farmName.trim(), cleanEmail, hashedPassword, phone || '', address || '', userRole]
    );

    const userId = result.insertId;
    const token = generateToken(userId);

    res.status(201).json({
      success: true,
      token,
      user: {
        id: userId,
        name: name.trim(),
        farmName: farmName.trim(),
        email: cleanEmail,
        phone: phone || '',
        address: address || '',
        role: userRole,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Login farm owner
// @route   POST /api/auth/login
// @access  Public
exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password',
      });
    }

    const pool = getPool();
    const cleanEmail = email.trim().toLowerCase();

    const [rows] = await pool.query(
      'SELECT id, name, farmName, email, password, phone, address, role FROM users WHERE email = ?',
      [cleanEmail]
    );

    if (!rows.length) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const user = rows[0];
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    const token = generateToken(user.id);

    res.status(200).json({
      success: true,
      token,
      user: {
        id: user.id,
        name: user.name,
        farmName: user.farmName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        role: user.role || 'farmer',
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get currently logged in farm owner profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      user: {
        id: req.user.id,
        name: req.user.name,
        farmName: req.user.farmName,
        email: req.user.email,
        phone: req.user.phone,
        address: req.user.address,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Update profile
// @route   PUT /api/auth/profile
// @access  Private
exports.updateProfile = async (req, res, next) => {
  try {
    const pool = getPool();
    const { name, farmName, phone, address } = req.body;

    await pool.query(
      'UPDATE users SET name = COALESCE(?, name), farmName = COALESCE(?, farmName), phone = COALESCE(?, phone), address = COALESCE(?, address) WHERE id = ?',
      [name, farmName, phone, address, req.user.id]
    );

    const [rows] = await pool.query(
      'SELECT id, name, farmName, email, phone, address FROM users WHERE id = ?',
      [req.user.id]
    );

    res.status(200).json({
      success: true,
      user: rows[0],
    });
  } catch (error) {
    next(error);
  }
};
