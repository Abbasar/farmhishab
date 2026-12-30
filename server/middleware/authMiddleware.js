const jwt = require('jsonwebtoken');
const { getPool, getJwtSecret } = require('../config/db');

const protect = async (req, res, next) => {
  let token;

  if (
    req.headers.authorization &&
    req.headers.authorization.startsWith('Bearer')
  ) {
    token = req.headers.authorization.split(' ')[1];
  }

  if (!token) {
    return res.status(401).json({
      success: false,
      message: 'Not authorized to access this route. Please log in.',
    });
  }

  try {
    const secret = getJwtSecret();
    const decoded = jwt.verify(token, secret);

    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT id, name, farmName, email, phone, address, role, parentOwnerId, staffRole, createdAt, updatedAt FROM users WHERE id = ?',
      [decoded.id]
    );

    if (!rows.length) {
      return res.status(401).json({
        success: false,
        message: 'The user belonging to this token no longer exists.',
      });
    }

    const user = rows[0];
    const effectiveOwnerId = user.parentOwnerId || user.id;

    // Resolve active farmId from x-farm-id header (if owned by effectiveOwnerId)
    let activeFarm = null;
    const headerFarmId = req.headers['x-farm-id'];
    if (headerFarmId && user.role !== 'admin') {
      const [farmRows] = await pool.query(
        'SELECT * FROM farms WHERE id = ? AND ownerId = ?',
        [Number(headerFarmId), effectiveOwnerId]
      );
      if (farmRows.length > 0) {
        activeFarm = farmRows[0];
      }
    }

    req.user = {
      ...user,
      effectiveOwnerId,
      // Keep req.user.id as effectiveOwnerId for data queries so Staff see their Owner's farm data,
      // while preserving actorId for self-actions (like changePassword)
      actorId: user.id,
      id: effectiveOwnerId,
    };
    req.activeFarm = activeFarm;
    req.farmId = activeFarm ? activeFarm.id : null;
    next();
  } catch (error) {
    console.error('Auth verification error:', error.message);
    return res.status(401).json({
      success: false,
      message: 'Invalid or expired authentication token',
    });
  }
};

const requireActiveSubscription = (req, res, next) => {
  if (!req.activeFarm || req.user?.role === 'admin') {
    return next();
  }
  const f = req.activeFarm;
  if (f.packageStatus === 'pending') {
    return res.status(402).json({
      success: false,
      code: 'PACKAGE_PENDING',
      message: `Payment for "${f.name}" is pending Admin verification.`,
      farmId: String(f.id),
      farmName: f.name,
    });
  }
  const isExpiredDate = f.expiresAt && new Date(f.expiresAt) < new Date();
  if (f.packageStatus === 'expired' || isExpiredDate) {
    return res.status(402).json({
      success: false,
      code: 'PACKAGE_EXPIRED',
      message: `Package for "${f.name}" has expired. Please renew your package to continue.`,
      farmId: String(f.id),
      farmName: f.name,
    });
  }
  next();
};

module.exports = { protect, requireActiveSubscription };
