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
    const { name, farmType, packagePlan, location } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ success: false, message: 'Farm name is required' });
    }

    const type = farmType || 'cow';
    const pkg = PACKAGE_CATALOG[type] || PACKAGE_CATALOG.cow;
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const [result] = await pool.query(
      `INSERT INTO farms (ownerId, name, farmType, packagePlan, packageStatus, monthlyFee, expiresAt, location, isActive)
       VALUES (?, ?, ?, ?, 'active', ?, ?, ?, 1)`,
      [
        req.user.id,
        name.trim(),
        type,
        packagePlan || pkg.id,
        pkg.monthlyFee,
        expiresAt,
        location || '',
      ]
    );

    const [rows] = await pool.query('SELECT * FROM farms WHERE id = ?', [result.insertId]);
    res.status(201).json({
      success: true,
      data: formatFarm(rows[0]),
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
    const nextType = req.body.farmType || existing.farmType;
    const pkg = PACKAGE_CATALOG[nextType] || PACKAGE_CATALOG.cow;

    await pool.query(
      `UPDATE farms SET
        name = ?, farmType = ?, packagePlan = ?, packageStatus = ?, monthlyFee = ?, location = ?
       WHERE id = ? AND ownerId = ?`,
      [
        req.body.name !== undefined ? req.body.name.trim() : existing.name,
        nextType,
        req.body.packagePlan || pkg.id,
        req.body.packageStatus || existing.packageStatus,
        req.body.monthlyFee !== undefined ? Number(req.body.monthlyFee) : pkg.monthlyFee,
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
