const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPool, getJwtSecret } = require('../config/db');

const PACKAGE_PRICING = {
  cow: { id: 'dairy_pro', label: 'Dairy & Cattle Package', monthlyFee: 499 },
  poultry: { id: 'poultry_pro', label: 'Poultry Flock & Hatchery Package', monthlyFee: 499 },
  goat: { id: 'goat_pro', label: 'Goat & Small Ruminant Package', monthlyFee: 399 },
  sheep: { id: 'sheep_pro', label: 'Sheep Farm Package', monthlyFee: 399 },
  buffalo: { id: 'buffalo_pro', label: 'Buffalo Dairy Package', monthlyFee: 499 },
  mixed: { id: 'mixed_pro', label: 'Multi-Species Bundle Package', monthlyFee: 899 },
};

const generateToken = (id) => jwt.sign({ id }, getJwtSecret(), { expiresIn: '30d' });

// @desc    Public / Farmer Package Purchase from Home Page
// @route   POST /api/admin/orders
// @access  Public (or logged-in user)
exports.createPackageOrder = async (req, res, next) => {
  try {
    const pool = getPool();
    const {
      buyerName,
      buyerEmail,
      buyerPhone,
      password,
      farmName,
      farmType,
      paymentMethod,
      transactionId,
      notes,
    } = req.body;

    if (!buyerEmail || !farmName) {
      return res.status(400).json({
        success: false,
        message: 'Email and Farm Name are required',
      });
    }

    const cleanEmail = buyerEmail.trim().toLowerCase();
    const type = farmType || 'cow';
    const pkg = PACKAGE_PRICING[type] || PACKAGE_PRICING.cow;

    let userId = null;
    let token = null;
    let userObj = null;

    const [existingUsers] = await pool.query(
      'SELECT id, name, farmName, email, phone, address, role FROM users WHERE email = ?',
      [cleanEmail]
    );

    if (existingUsers.length > 0) {
      userObj = existingUsers[0];
      userId = userObj.id;
    } else {
      if (!password || password.length < 6) {
        return res.status(400).json({
          success: false,
          message: 'Please provide a password (min 6 characters) to create your account',
        });
      }
      const salt = await bcrypt.genSalt(10);
      const hashedPassword = await bcrypt.hash(password, salt);
      const [uRes] = await pool.query(
        'INSERT INTO users (name, farmName, email, password, phone, address, role) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          (buyerName || farmName).trim(),
          farmName.trim(),
          cleanEmail,
          hashedPassword,
          buyerPhone || '',
          '',
          'farmer',
        ]
      );
      userId = uRes.insertId;
      token = generateToken(userId);
      userObj = {
        id: userId,
        name: (buyerName || farmName).trim(),
        farmName: farmName.trim(),
        email: cleanEmail,
        phone: buyerPhone || '',
        address: '',
        role: 'farmer',
      };
    }

    // Create the farm record immediately (trial/active) so farmer can start using it
    const [farmRes] = await pool.query(
      `INSERT INTO farms (ownerId, name, farmType, packagePlan, packageStatus, monthlyFee, location, isActive)
       VALUES (?, ?, ?, ?, 'trial', ?, '', 1)`,
      [userId, farmName.trim(), type, pkg.id, pkg.monthlyFee]
    );

    // Record the package order for Admin verification & business tracking
    const [orderRes] = await pool.query(
      `INSERT INTO package_orders
        (userId, buyerName, buyerEmail, buyerPhone, farmName, farmType, packagePlan, monthlyFee, paymentMethod, transactionId, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
      [
        userId,
        (buyerName || userObj.name || farmName).trim(),
        cleanEmail,
        buyerPhone || userObj.phone || '',
        farmName.trim(),
        type,
        pkg.id,
        pkg.monthlyFee,
        paymentMethod || 'bkash',
        transactionId || '',
        notes || `Farm ID #${farmRes.insertId}`,
      ]
    );

    res.status(201).json({
      success: true,
      message: 'Package order submitted! Your farm trial is active while Admin verifies payment.',
      token,
      user: userObj,
      farmId: String(farmRes.insertId),
      orderId: String(orderRes.insertId),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Claim Admin role if zero admins exist yet (for business owner bootstrap)
// @route   POST /api/admin/claim-owner
// @access  Private
exports.claimOwnerAdmin = async (req, res, next) => {
  try {
    const pool = getPool();
    const [admins] = await pool.query("SELECT id FROM users WHERE role = 'admin'");
    if (admins.length > 0 && req.user.role !== 'admin') {
      return res.status(403).json({
        success: false,
        message: 'An Admin already exists. Ask the existing Admin to promote your account.',
      });
    }

    await pool.query("UPDATE users SET role = 'admin' WHERE id = ?", [req.user.id]);
    const [rows] = await pool.query(
      'SELECT id, name, farmName, email, phone, address, role FROM users WHERE id = ?',
      [req.user.id]
    );
    res.status(200).json({ success: true, user: rows[0] });
  } catch (error) {
    next(error);
  }
};

// @desc    Get Admin Business Overview (KPIs, Users, Farms, Orders)
// @route   GET /api/admin/overview
// @access  Private (Admin only)
exports.getAdminOverview = async (req, res, next) => {
  try {
    const pool = getPool();
    const [users] = await pool.query(
      'SELECT id, name, farmName, email, phone, role, createdAt FROM users ORDER BY createdAt DESC'
    );
    const [farms] = await pool.query(
      `SELECT f.*, u.name AS ownerName, u.email AS ownerEmail
       FROM farms f
       LEFT JOIN users u ON f.ownerId = u.id
       ORDER BY f.createdAt DESC`
    );
    const [orders] = await pool.query(
      'SELECT * FROM package_orders ORDER BY createdAt DESC'
    );
    const [animalStats] = await pool.query('SELECT COUNT(*) AS totalAnimals FROM animals');
    const [txStats] = await pool.query('SELECT COUNT(*) AS totalTransactions FROM transactions');

    const activeFarms = farms.filter((f) => f.packageStatus === 'active');
    const totalMRR = activeFarms.reduce((sum, f) => sum + (Number(f.monthlyFee) || 0), 0);
    const pendingOrders = orders.filter((o) => o.status === 'pending').length;

    res.status(200).json({
      success: true,
      stats: {
        totalUsers: users.length,
        totalFarms: farms.length,
        activeFarms: activeFarms.length,
        pendingOrders,
        totalMRR,
        totalAnimals: Number(animalStats[0]?.totalAnimals || 0),
        totalTransactions: Number(txStats[0]?.totalTransactions || 0),
      },
      users: users.map((u) => ({ ...u, _id: String(u.id) })),
      farms: farms.map((f) => ({
        ...f,
        _id: String(f.id),
        monthlyFee: Number(f.monthlyFee) || 0,
      })),
      orders: orders.map((o) => ({
        ...o,
        _id: String(o.id),
        monthlyFee: Number(o.monthlyFee) || 0,
      })),
    });
  } catch (error) {
    next(error);
  }
};

// @desc    Approve or Reject Package Order
// @route   PUT /api/admin/orders/:id
// @access  Private (Admin only)
exports.updateOrderStatus = async (req, res, next) => {
  try {
    const pool = getPool();
    const { status } = req.body; // 'approved' | 'rejected' | 'pending'
    const [orders] = await pool.query('SELECT * FROM package_orders WHERE id = ?', [req.params.id]);
    if (!orders.length) {
      return res.status(404).json({ success: false, message: 'Order not found' });
    }

    const order = orders[0];
    await pool.query('UPDATE package_orders SET status = ? WHERE id = ?', [status, req.params.id]);

    // If approved, activate matching farm for 30 days
    if (status === 'approved' && order.userId) {
      await pool.query(
        `UPDATE farms SET packageStatus = 'active', expiresAt = DATE_ADD(NOW(), INTERVAL 30 DAY)
         WHERE ownerId = ? AND name = ?`,
        [order.userId, order.farmName]
      );
    }

    res.status(200).json({ success: true, message: `Order marked as ${status}` });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin update any farm subscription/status/fee
// @route   PUT /api/admin/farms/:id
// @access  Private (Admin only)
exports.adminUpdateFarm = async (req, res, next) => {
  try {
    const pool = getPool();
    const { packageStatus, monthlyFee, farmType, packagePlan } = req.body;
    await pool.query(
      `UPDATE farms SET
        packageStatus = COALESCE(?, packageStatus),
        monthlyFee = COALESCE(?, monthlyFee),
        farmType = COALESCE(?, farmType),
        packagePlan = COALESCE(?, packagePlan)
       WHERE id = ?`,
      [
        packageStatus || null,
        monthlyFee !== undefined ? Number(monthlyFee) : null,
        farmType || null,
        packagePlan || null,
        req.params.id,
      ]
    );
    res.status(200).json({ success: true, message: 'Farm package updated' });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin update user role
// @route   PUT /api/admin/users/:id
// @access  Private (Admin only)
exports.adminUpdateUser = async (req, res, next) => {
  try {
    const pool = getPool();
    const { role } = req.body;
    await pool.query('UPDATE users SET role = ? WHERE id = ?', [role || 'farmer', req.params.id]);
    res.status(200).json({ success: true, message: 'User updated' });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin delete user
// @route   DELETE /api/admin/users/:id
// @access  Private (Admin only)
exports.adminDeleteUser = async (req, res, next) => {
  try {
    if (String(req.params.id) === String(req.user.id)) {
      return res.status(400).json({ success: false, message: 'Cannot delete your own admin account' });
    }
    const pool = getPool();
    await pool.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    res.status(200).json({ success: true, message: 'User deleted' });
  } catch (error) {
    next(error);
  }
};
