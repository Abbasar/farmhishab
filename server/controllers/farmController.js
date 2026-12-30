const { getPool } = require('../config/db');

const PACKAGE_CATALOG = {
  cow: { id: 'dairy_pro', label: 'Dairy & Cattle Package', monthlyFee: 499 },
  poultry: { id: 'poultry_pro', label: 'Poultry Flock & Hatchery Package', monthlyFee: 499 },
  goat: { id: 'goat_pro', label: 'Goat & Small Ruminant Package', monthlyFee: 399 },
  sheep: { id: 'sheep_pro', label: 'Sheep Farm Package', monthlyFee: 399 },
  buffalo: { id: 'buffalo_pro', label: 'Buffalo Dairy Package', monthlyFee: 499 },
  mixed: { id: 'mixed_pro', label: 'Multi-Species Bundle Package', monthlyFee: 899 },
};

function formatFarm(row) {
  return {
    id: row.id,
    _id: String(row.id),
    owner: row.ownerId,
    name: row.name,
    farmType: row.farmType,
    packagePlan: row.packagePlan,
    packageStatus: row.packageStatus,
    monthlyFee: Number(row.monthlyFee) || 0,
    expiresAt: row.expiresAt || null,
    location: row.location || '',
    isActive: Boolean(row.isActive),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

async function backfillNullFarmIds(pool, ownerId, primaryFarmId) {
  try {
    const [farms] = await pool.query('SELECT id, farmType FROM farms WHERE ownerId = ? ORDER BY id ASC', [ownerId]);
    for (const f of farms) {
      if (f.farmType && f.farmType !== 'mixed') {
        await pool.query(
          'UPDATE `animals` SET farmId = ? WHERE ownerId = ? AND farmId IS NULL AND LOWER(species) = ?',
          [f.id, ownerId, f.farmType.toLowerCase()]
        );
      }
    }
  } catch (e) {
    // ignore
  }
  const tables = ['animals', 'inventories', 'ration_plans', 'transactions', 'cashboxes'];
  for (const tbl of tables) {
    try {
      await pool.query(
        `UPDATE \`${tbl}\` SET farmId = ? WHERE ownerId = ? AND farmId IS NULL`,
        [primaryFarmId, ownerId]
      );
    } catch (e) {
      // ignore if table/column not ready
    }
  }
}

async function ensurePrimaryFarm(pool, ownerId) {
  const [rows] = await pool.query(
    'SELECT * FROM farms WHERE ownerId = ? ORDER BY id ASC',
    [ownerId]
  );
  if (rows.length > 0) {
    await backfillNullFarmIds(pool, ownerId, rows[0].id);
    return rows;
  }

  const [users] = await pool.query('SELECT farmName FROM users WHERE id = ?', [ownerId]);
  const farmName = users[0]?.farmName || 'My Primary Farm';
  const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

  const [res] = await pool.query(
    `INSERT INTO farms (ownerId, name, farmType, packagePlan, packageStatus, monthlyFee, expiresAt, location, isActive)
     VALUES (?, ?, 'cow', 'dairy_pro', 'active', 499, ?, '', 1)`,
    [ownerId, farmName, expiresAt]
  );
  await backfillNullFarmIds(pool, ownerId, res.insertId);
  const [created] = await pool.query('SELECT * FROM farms WHERE id = ?', [res.insertId]);
  return created;
}

exports.getFarms = async (req, res, next) => {
  try {
    if (req.user.role === 'admin') {
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot access farmer workspaces. Sign up separately as a farmer.',
      });
    }
    const pool = getPool();
    const rows = await ensurePrimaryFarm(pool, req.user.id);
    const farms = rows.map(formatFarm);
    const totalMonthlyBilling = farms.reduce(
      (sum, f) => sum + (f.packageStatus === 'active' ? f.monthlyFee : 0),
      0
    );

    res.status(200).json({
      success: true,
      data: farms,
      catalog: PACKAGE_CATALOG,
      totalMonthlyBilling,
    });
  } catch (error) {
    next(error);
  }
};

exports.createFarm = async (req, res, next) => {
  try {
    const pool = getPool();
    await ensurePrimaryFarm(pool, req.user.id);
    const { getBusinessSettings, formatPackage } = require('./packageController');
    const settings = await getBusinessSettings(pool);

    const { name, farmType, packageId, packagePlan, location, orderType, paymentMethod, senderPhone, transactionId } =
      req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Farm name is required' });
    }

    let pkg = null;
    if (packageId) {
      const [pRows] = await pool.query('SELECT * FROM packages WHERE id = ? OR slug = ? LIMIT 1', [
        packageId,
        String(packageId),
      ]);
      if (pRows.length) pkg = formatPackage(pRows[0]);
    }
    if (!pkg) {
      const [pRows] = await pool.query(
        'SELECT * FROM packages WHERE farmType = ? AND isActive = 1 ORDER BY id ASC LIMIT 1',
        [farmType || 'cow']
      );
      if (pRows.length) pkg = formatPackage(pRows[0]);
    }

    const type = pkg?.farmType || farmType || 'cow';
    const planSlug = pkg?.slug || packagePlan || PACKAGE_CATALOG[type]?.id || 'dairy_pro';
    const fee = pkg ? (pkg.isFree ? 0 : pkg.monthlyFee) : PACKAGE_CATALOG[type]?.monthlyFee || 499;
    const isFreePkg = Boolean(pkg?.isFree) || fee === 0;
    const requestedTrial = orderType === 'trial';

    if (requestedTrial && settings.allowTrial === false) {
      return res.status(400).json({
        success: false,
        message: 'Free trial is disabled by Admin. Please submit payment to activate.',
      });
    }

    if (!isFreePkg && !requestedTrial && settings.requireTrxId !== false) {
      if (!transactionId || !transactionId.trim()) {
        return res.status(400).json({
          success: false,
          message: 'Payment Transaction ID (TrxID) is required to create a paid farm package.',
        });
      }
    }

    let farmStatus = 'pending';
    let orderStatus = 'pending';
    let expiresAt = null;
    const trialDays = Number(pkg?.trialDays) || Number(settings.defaultTrialDays) || 7;
    const durationDays = Number(pkg?.durationDays) || 30;

    if (isFreePkg && settings.autoApproveFree !== false) {
      farmStatus = 'active';
      orderStatus = 'approved';
      expiresAt = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
    } else if (requestedTrial) {
      farmStatus = 'trial';
      orderStatus = 'approved';
      expiresAt = new Date(Date.now() + trialDays * 24 * 60 * 60 * 1000);
    }

    const [result] = await pool.query(
      `INSERT INTO farms (ownerId, name, farmType, packagePlan, packageStatus, monthlyFee, expiresAt, location, isActive)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [req.user.id, name.trim(), type, planSlug, farmStatus, fee, expiresAt, location || '']
    );

    const [users] = await pool.query('SELECT name, email, phone FROM users WHERE id = ?', [req.user.id]);
    const u = users[0] || {};
    await pool.query(
      `INSERT INTO package_orders
        (userId, farmId, orderType, buyerName, buyerEmail, buyerPhone, senderPhone, farmName, farmType, packagePlan, monthlyFee, paymentMethod, transactionId, status, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        result.insertId,
        isFreePkg ? 'free' : requestedTrial ? 'trial' : 'purchase',
        u.name || name.trim(),
        u.email || '',
        u.phone || '',
        senderPhone || u.phone || '',
        name.trim(),
        type,
        planSlug,
        fee,
        requestedTrial ? 'trial' : isFreePkg ? 'free' : paymentMethod || 'bkash',
        transactionId || (requestedTrial ? 'FREE-TRIAL' : isFreePkg ? 'FREE-PLAN' : ''),
        orderStatus,
        `Farm ID #${result.insertId}`,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM farms WHERE id = ?', [result.insertId]);
    res.status(201).json({
      success: true,
      data: formatFarm(rows[0]),
      message:
        farmStatus === 'active'
          ? 'Free farm package activated!'
          : farmStatus === 'trial'
          ? `${trialDays}-day free trial activated!`
          : 'Payment submitted! Pending Admin verification.',
    });
  } catch (error) {
    next(error);
  }
};

exports.renewFarm = async (req, res, next) => {
  try {
    const pool = getPool();
    const { getBusinessSettings, formatPackage } = require('./packageController');
    const settings = await getBusinessSettings(pool);

    const [existingRows] = await pool.query(
      'SELECT * FROM farms WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }
    const farm = existingRows[0];
    const { packageId, paymentMethod, senderPhone, transactionId } = req.body;

    let pkg = null;
    if (packageId) {
      const [pRows] = await pool.query('SELECT * FROM packages WHERE id = ? OR slug = ? LIMIT 1', [
        packageId,
        String(packageId),
      ]);
      if (pRows.length) pkg = formatPackage(pRows[0]);
    } else {
      const [pRows] = await pool.query('SELECT * FROM packages WHERE slug = ? LIMIT 1', [
        farm.packagePlan,
      ]);
      if (pRows.length) pkg = formatPackage(pRows[0]);
    }

    const fee = pkg ? (pkg.isFree ? 0 : pkg.monthlyFee) : Number(farm.monthlyFee) || 499;
    const isFreePkg = Boolean(pkg?.isFree) || fee === 0;
    const durationDays = Number(pkg?.durationDays) || 30;

    if (!isFreePkg && settings.requireTrxId !== false && (!transactionId || !transactionId.trim())) {
      return res.status(400).json({
        success: false,
        message: 'Payment Transaction ID (TrxID) is required to submit renewal payment.',
      });
    }

    let nextStatus = 'pending';
    let orderStatus = 'pending';
    let nextExpires = farm.expiresAt;

    if (isFreePkg && settings.autoApproveFree !== false) {
      nextStatus = 'active';
      orderStatus = 'approved';
      nextExpires = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000);
    }

    await pool.query(
      'UPDATE farms SET packagePlan = ?, monthlyFee = ?, packageStatus = ?, expiresAt = ? WHERE id = ?',
      [pkg?.slug || farm.packagePlan, fee, nextStatus, nextExpires, farm.id]
    );

    const [users] = await pool.query('SELECT name, email, phone FROM users WHERE id = ?', [req.user.id]);
    const u = users[0] || {};
    await pool.query(
      `INSERT INTO package_orders
        (userId, farmId, orderType, buyerName, buyerEmail, buyerPhone, senderPhone, farmName, farmType, packagePlan, monthlyFee, paymentMethod, transactionId, status, notes)
       VALUES (?, ?, 'renewal', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        farm.id,
        u.name || farm.name,
        u.email || '',
        u.phone || '',
        senderPhone || u.phone || '',
        farm.name,
        farm.farmType,
        pkg?.slug || farm.packagePlan,
        fee,
        isFreePkg ? 'free' : paymentMethod || 'bkash',
        transactionId || (isFreePkg ? 'FREE-RENEW' : ''),
        orderStatus,
        `Renewal for Farm ID #${farm.id}`,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM farms WHERE id = ?', [farm.id]);
    res.status(200).json({
      success: true,
      data: formatFarm(rows[0]),
      message:
        nextStatus === 'active'
          ? 'Free package renewed!'
          : 'Renewal payment submitted! Admin will verify and activate shortly.',
    });
  } catch (error) {
    next(error);
  }
};

exports.updateFarm = async (req, res, next) => {
  try {
    const pool = getPool();
    const [existingRows] = await pool.query(
      'SELECT * FROM farms WHERE id = ? AND ownerId = ?',
      [req.params.id, req.user.id]
    );
    if (!existingRows.length) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }

    const existing = existingRows[0];

    await pool.query(
      'UPDATE farms SET name = ?, location = ? WHERE id = ? AND ownerId = ?',
      [
        req.body.name !== undefined ? req.body.name.trim() : existing.name,
        req.body.location !== undefined ? req.body.location : existing.location,
        req.params.id,
        req.user.id,
      ]
    );

    const [rows] = await pool.query('SELECT * FROM farms WHERE id = ?', [req.params.id]);
    res.status(200).json({
      success: true,
      data: formatFarm(rows[0]),
    });
  } catch (error) {
    next(error);
  }
};

exports.deleteFarm = async (req, res, next) => {
  try {
    const pool = getPool();
    const [allRows] = await pool.query('SELECT id FROM farms WHERE ownerId = ?', [req.user.id]);
    if (allRows.length <= 1) {
      return res.status(400).json({
        success: false,
        message: 'At least one active farm package must remain on your account.',
      });
    }

    const [result] = await pool.query('DELETE FROM farms WHERE id = ? AND ownerId = ?', [
      req.params.id,
      req.user.id,
    ]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ success: false, message: 'Farm not found' });
    }

    res.status(200).json({ success: true, message: 'Farm & package removed successfully' });
  } catch (error) {
    next(error);
  }
};
