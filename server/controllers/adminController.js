const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { getPool, getJwtSecret } = require('../config/db');
const { formatPackage, getBusinessSettings } = require('./packageController');

const generateToken = (id) => jwt.sign({ id }, getJwtSecret(), { expiresIn: '30d' });

async function findPackage(pool, packageId, farmType) {
  if (packageId) {
    const [byId] = await pool.query('SELECT * FROM packages WHERE id = ? OR slug = ? LIMIT 1', [
      packageId,
      String(packageId),
    ]);
    if (byId.length) return formatPackage(byId[0]);
  }
  const [byType] = await pool.query(
    'SELECT * FROM packages WHERE farmType = ? AND isActive = 1 ORDER BY id ASC LIMIT 1',
    [farmType || 'cow']
  );
  if (byType.length) return formatPackage(byType[0]);
  return {
    slug: 'dairy_pro',
    name: 'Dairy & Cattle Package',
    farmType: farmType || 'cow',
    monthlyFee: 499,
    isFree: false,
    trialDays: 7,
    durationDays: 30,
  };
}

// @desc    Public / Farmer Package Purchase or Trial from Home Page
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
      packageId,
      orderType, // 'purchase' | 'trial' | 'free'
      paymentMethod,
      senderPhone,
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
    const pkg = await findPackage(pool, packageId, farmType);
    const settings = await getBusinessSettings(pool);
    const type = pkg.farmType || farmType || 'cow';
    const isFreePkg = pkg.isFree || Number(pkg.monthlyFee) === 0;
    const requestedTrial = orderType === 'trial';

    if (requestedTrial && settings.allowTrial === false) {
      return res.status(400).json({
        success: false,
        message: 'Free trial is currently disabled by Admin. Please purchase a package.',
      });
    }

    if (!isFreePkg && !requestedTrial && settings.requireTrxId !== false) {
      if (!transactionId || !transactionId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Payment Transaction ID (TrxID) is required to submit a paid package order.',
        });
      }
    }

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

    let farmStatus = 'pending';
    let orderStatus = 'pending';
    let expiresAt = null;
    const trialDays = Number(pkg.trialDays) || Number(settings.defaultTrialDays) || 7;
    const durationDays = Number(pkg.durationDays) || 30;

    if (isFreePkg && settings.autoApproveFree !== false) {
      farmStatus = 'active';
      orderStatus = 'approved';
      expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
    } else if (requestedTrial) {
      farmStatus = 'trial';
      orderStatus = 'approved';
      expiresAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000);
    }

    const [farmRes] = await pool.query(
      `INSERT INTO farms (ownerId, name, farmType, packagePlan, packageStatus, monthlyFee, expiresAt, location, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, '', 1)`,
      [
        userId,
        farmName.trim(),
        type,
        pkg.slug,
        farmStatus,
        isFreePkg ? 0 : pkg.monthlyFee,
        expiresAt,
      ]
    );

    const resolvedOrderType = isFreePkg ? 'free' : requestedTrial ? 'trial' : 'purchase';
    const [orderRes] = await pool.query(
      `INSERT INTO package_orders
        (userId, farmId, orderType, buyerName, buyerEmail, buyerPhone, senderPhone, farmName, farmType, packagePlan, monthlyFee, paymentMethod, transactionId, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        userId,
        farmRes.insertId,
        resolvedOrderType,
        (buyerName || userObj.name || farmName).trim(),
        cleanEmail,
        buyerPhone || userObj.phone || '',
        senderPhone || buyerPhone || '',
        farmName.trim(),
        type,
        pkg.slug,
        isFreePkg ? 0 : pkg.monthlyFee,
        requestedTrial ? 'trial' : isFreePkg ? 'free' : paymentMethod || 'bkash',
        transactionId || (requestedTrial ? 'FREE-TRIAL' : isFreePkg ? 'FREE-PLAN' : ''),
        orderStatus,
        notes || `Farm ID #${farmRes.insertId}`,
      ]
    );

    const message =
      farmStatus === 'active'
        ? 'Free package activated immediately!'
        : farmStatus === 'trial'
        ? `${trialDays}-day free trial activated! You can start using your farm now.`
        : 'Payment submitted! Your farm will be activated as soon as Admin verifies your payment.';

    res.status(201).json({
      success: true,
      message,
      token,
      user: userObj,
      farmId: String(farmRes.insertId),
      orderId: String(orderRes.insertId),
      packageStatus: farmStatus,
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

// @desc    Get Admin Business Overview (KPIs, Users, Farms, Orders, Packages, Settings)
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
    const [orders] = await pool.query('SELECT * FROM package_orders ORDER BY createdAt DESC');
    const [packages] = await pool.query('SELECT * FROM packages ORDER BY sortOrder ASC, id ASC');
    const settings = await getBusinessSettings(pool);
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
      packages: packages.map(formatPackage),
      settings,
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

    if (status === 'approved') {
      const [pkgRows] = await pool.query('SELECT durationDays FROM packages WHERE slug = ? LIMIT 1', [
        order.packagePlan,
      ]);
      const durationDays = Number(pkgRows[0]?.durationDays) || 30;
      if (order.farmId) {
        await pool.query(
          `UPDATE farms SET packageStatus = 'active', monthlyFee = ?, expiresAt = DATE_ADD(NOW(), INTERVAL ? DAY)
           WHERE id = ?`,
          [Number(order.monthlyFee) || 0, durationDays, order.farmId]
        );
      } else if (order.userId) {
        await pool.query(
          `UPDATE farms SET packageStatus = 'active', expiresAt = DATE_ADD(NOW(), INTERVAL ? DAY)
           WHERE ownerId = ? AND name = ?`,
          [durationDays, order.userId, order.farmName]
        );
      }
    } else if (status === 'rejected' && order.farmId) {
      await pool.query(
        "UPDATE farms SET packageStatus = 'expired' WHERE id = ? AND packageStatus = 'pending'",
        [order.farmId]
      );
    }

    res.status(200).json({ success: true, message: `Order marked as ${status}` });
  } catch (error) {
    next(error);
  }
};

// @desc    Admin update any farm subscription/status/fee/trial/free
// @route   PUT /api/admin/farms/:id
// @access  Private (Admin only)
exports.adminUpdateFarm = async (req, res, next) => {
  try {
    const pool = getPool();
    const { packageStatus, monthlyFee, farmType, packagePlan, grantDays, grantFree, expiresAt } = req.body;

    let nextStatus = packageStatus || null;
    let nextFee = monthlyFee !== undefined ? Number(monthlyFee) : null;
    let nextExpires = expiresAt ? new Date(expiresAt) : null;

    if (grantFree) {
      nextStatus = 'active';
      nextFee = 0;
      const days = Number(grantDays) || 365;
      nextExpires = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
    } else if (grantDays && Number(grantDays) > 0) {
      nextExpires = new Date(Date.now() + Number(grantDays) * 24 * 60 * 60 * 1000);
      if (!nextStatus) nextStatus = 'active';
    }

    await pool.query(
      `UPDATE farms SET
        packageStatus = COALESCE(?, packageStatus),
        monthlyFee = COALESCE(?, monthlyFee),
        farmType = COALESCE(?, farmType),
        packagePlan = COALESCE(?, packagePlan),
        expiresAt = COALESCE(?, expiresAt)
       WHERE id = ?`,
      [nextStatus, nextFee, farmType || null, packagePlan || null, nextExpires, req.params.id]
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

// ================= PACKAGE CRUD =================

exports.getAdminPackages = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query('SELECT * FROM packages ORDER BY sortOrder ASC, id ASC');
    res.status(200).json({ success: true, data: rows.map(formatPackage) });
  } catch (error) {
    next(error);
  }
};

exports.createPackage = async (req, res, next) => {
  try {
    const pool = getPool();
    const {
      name,
      slug,
      farmType,
      monthlyFee,
      isFree,
      trialDays,
      durationDays,
      badge,
      description,
      features,
      isActive,
      sortOrder,
    } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Package name is required' });
    }

    const cleanSlug =
      (slug && slug.trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_')) ||
      `${(farmType || 'cow').toLowerCase()}_${Date.now().toString(36)}`;

    const featArr = Array.isArray(features)
      ? features
      : typeof features === 'string'
      ? features.split('\n').map((s) => s.trim()).filter(Boolean)
      : [];

    const [resInsert] = await pool.query(
      `INSERT INTO packages (slug, name, farmType, monthlyFee, isFree, trialDays, durationDays, badge, description, features, isActive, sortOrder)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        cleanSlug,
        name.trim(),
        farmType || 'cow',
        isFree ? 0 : Number(monthlyFee) || 0,
        isFree ? 1 : 0,
        Number(trialDays) >= 0 ? Number(trialDays) : 7,
        Number(durationDays) > 0 ? Number(durationDays) : 30,
        badge || '',
        description || '',
        JSON.stringify(featArr),
        isActive === false ? 0 : 1,
        Number(sortOrder) || 0,
      ]
    );
    const [created] = await pool.query('SELECT * FROM packages WHERE id = ?', [resInsert.insertId]);
    res.status(201).json({ success: true, data: formatPackage(created[0]) });
  } catch (error) {
    next(error);
  }
};

exports.updatePackage = async (req, res, next) => {
  try {
    const pool = getPool();
    const {
      name,
      farmType,
      monthlyFee,
      isFree,
      trialDays,
      durationDays,
      badge,
      description,
      features,
      isActive,
      sortOrder,
    } = req.body;

    const featArr = Array.isArray(features)
      ? features
      : typeof features === 'string'
      ? features.split('\n').map((s) => s.trim()).filter(Boolean)
      : null;

    await pool.query(
      `UPDATE packages SET
        name = COALESCE(?, name),
        farmType = COALESCE(?, farmType),
        monthlyFee = COALESCE(?, monthlyFee),
        isFree = COALESCE(?, isFree),
        trialDays = COALESCE(?, trialDays),
        durationDays = COALESCE(?, durationDays),
        badge = COALESCE(?, badge),
        description = COALESCE(?, description),
        features = COALESCE(?, features),
        isActive = COALESCE(?, isActive),
        sortOrder = COALESCE(?, sortOrder)
       WHERE id = ?`,
      [
        name !== undefined ? name.trim() : null,
        farmType || null,
        isFree ? 0 : monthlyFee !== undefined ? Number(monthlyFee) : null,
        isFree !== undefined ? (isFree ? 1 : 0) : null,
        trialDays !== undefined ? Number(trialDays) : null,
        durationDays !== undefined ? Number(durationDays) : null,
        badge !== undefined ? badge : null,
        description !== undefined ? description : null,
        featArr !== null ? JSON.stringify(featArr) : null,
        isActive !== undefined ? (isActive ? 1 : 0) : null,
        sortOrder !== undefined ? Number(sortOrder) : null,
        req.params.id,
      ]
    );
    const [updated] = await pool.query('SELECT * FROM packages WHERE id = ?', [req.params.id]);
    if (!updated.length) {
      return res.status(404).json({ success: false, message: 'Package not found' });
    }
    res.status(200).json({ success: true, data: formatPackage(updated[0]) });
  } catch (error) {
    next(error);
  }
};

exports.deletePackage = async (req, res, next) => {
  try {
    const pool = getPool();
    await pool.query('DELETE FROM packages WHERE id = ?', [req.params.id]);
    res.status(200).json({ success: true, message: 'Package deleted' });
  } catch (error) {
    next(error);
  }
};

// ================= BUSINESS & PAYMENT SETTINGS =================

exports.getSettings = async (req, res, next) => {
  try {
    const pool = getPool();
    const settings = await getBusinessSettings(pool);
    res.status(200).json({ success: true, data: settings });
  } catch (error) {
    next(error);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const pool = getPool();
    const current = await getBusinessSettings(pool);
    const nextConfig = { ...current, ...req.body };
    await pool.query(
      'INSERT INTO business_settings (id, config) VALUES (1, ?) ON DUPLICATE KEY UPDATE config = VALUES(config)',
      [JSON.stringify(nextConfig)]
    );
    res.status(200).json({ success: true, data: nextConfig, message: 'Business settings saved!' });
  } catch (error) {
    next(error);
  }
};
