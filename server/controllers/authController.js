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

    const userRole = cleanEmail === 'admin@gmail.com' ? 'admin' : 'farmer';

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
      'SELECT id, name, farmName, email, password, phone, address, role, staffRole, parentOwnerId FROM users WHERE email = ?',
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
        effectiveOwnerId: user.parentOwnerId || user.id,
        name: user.name,
        farmName: user.farmName,
        email: user.email,
        phone: user.phone,
        address: user.address,
        role: user.role || 'farmer',
        staffRole: user.staffRole || 'owner',
        parentOwnerId: user.parentOwnerId || null,
      },
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Get currently logged in farm owner / staff / admin profile
// @route   GET /api/auth/me
// @access  Private
exports.getMe = async (req, res, next) => {
  try {
    res.status(200).json({
      success: true,
      user: {
        id: req.user.actorId || req.user.id,
        effectiveOwnerId: req.user.id,
        name: req.user.name,
        farmName: req.user.farmName,
        email: req.user.email,
        phone: req.user.phone,
        address: req.user.address,
        role: req.user.role || 'farmer',
        staffRole: req.user.staffRole || 'owner',
        parentOwnerId: req.user.parentOwnerId || null,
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
    const actorId = req.user.actorId || req.user.id;
    const { name, farmName, phone, address } = req.body;

    await pool.query(
      'UPDATE users SET name = COALESCE(?, name), farmName = COALESCE(?, farmName), phone = COALESCE(?, phone), address = COALESCE(?, address) WHERE id = ?',
      [name, farmName, phone, address, actorId]
    );

    const [rows] = await pool.query(
      'SELECT id, name, farmName, email, phone, address, role, staffRole, parentOwnerId FROM users WHERE id = ?',
      [actorId]
    );

    res.status(200).json({
      success: true,
      user: rows[0],
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Change password (logged in user / admin / staff)
// @route   PUT /api/auth/change-password
// @access  Private
exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Current password and new password (min 6 chars) are required',
      });
    }

    const pool = getPool();
    const actorId = req.user.actorId || req.user.id;
    const [rows] = await pool.query('SELECT id, password FROM users WHERE id = ?', [actorId]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isMatch = await bcrypt.compare(currentPassword, rows[0].password);
    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(newPassword, salt);
    await pool.query('UPDATE users SET password = ? WHERE id = ?', [hashed, actorId]);

    res.status(200).json({ success: true, message: 'Password updated successfully!' });
  } catch (error) {
    next(error);
  }
};

// @desc    Request password reset OTP
// @route   POST /api/auth/forgot-password
// @access  Public
exports.forgotPassword = async (req, res, next) => {
  try {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ success: false, message: 'Email is required' });
    }

    const pool = getPool();
    const cleanEmail = email.trim().toLowerCase();
    const [rows] = await pool.query('SELECT id, email FROM users WHERE email = ?', [cleanEmail]);
    if (!rows.length) {
      return res.status(404).json({ success: false, message: 'No account found with this email' });
    }

    const otp = String(Math.floor(100000 + Math.random() * 900000));
    const expires = new Date(Date.now() + 15 * 60 * 1000);
    await pool.query('UPDATE users SET resetOtp = ?, resetOtpExpires = ? WHERE id = ?', [
      otp,
      expires,
      rows[0].id,
    ]);

    res.status(200).json({
      success: true,
      message: '6-digit verification OTP generated (valid for 15 minutes).',
      demoOtp: otp, // Shown in UI when SMTP/SMS gateway is not yet configured
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Reset password with OTP
// @route   POST /api/auth/reset-password
// @access  Public
exports.resetPassword = async (req, res, next) => {
  try {
    const { email, otp, newPassword } = req.body;
    if (!email || !otp || !newPassword || newPassword.length < 6) {
      return res.status(400).json({
        success: false,
        message: 'Email, 6-digit OTP, and new password (min 6 chars) are required',
      });
    }

    const pool = getPool();
    const cleanEmail = email.trim().toLowerCase();
    const [rows] = await pool.query(
      'SELECT id, resetOtp, resetOtpExpires FROM users WHERE email = ?',
      [cleanEmail]
    );

    if (!rows.length || !rows[0].resetOtp || rows[0].resetOtp !== String(otp).trim()) {
      return res.status(400).json({ success: false, message: 'Invalid verification OTP' });
    }

    if (rows[0].resetOtpExpires && new Date(rows[0].resetOtpExpires) < new Date()) {
      return res.status(400).json({ success: false, message: 'OTP has expired. Request a new one.' });
    }

    const salt = await bcrypt.genSalt(10);
    const hashed = await bcrypt.hash(newPassword, salt);
    await pool.query(
      'UPDATE users SET password = ?, resetOtp = NULL, resetOtpExpires = NULL WHERE id = ?',
      [hashed, rows[0].id]
    );

    res.status(200).json({
      success: true,
      message: 'Password reset successful! You can now log in.',
    });
  } catch (error) {
    next(error);
  }
};
