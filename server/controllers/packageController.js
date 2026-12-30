const { getPool } = require('../config/db');

function parseJson(val, fallback) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(val);
  } catch {
    return fallback;
  }
}

function formatPackage(row) {
  return {
    id: row.id,
    _id: String(row.id),
    slug: row.slug,
    name: row.name,
    farmType: row.farmType,
    monthlyFee: Number(row.monthlyFee) || 0,
    isFree: Boolean(row.isFree),
    trialDays: Number(row.trialDays) || 0,
    durationDays: Number(row.durationDays) || 30,
    badge: row.badge || '',
    description: row.description || '',
    features: parseJson(row.features, []),
    isActive: Boolean(row.isActive),
    sortOrder: Number(row.sortOrder) || 0,
  };
}

async function getBusinessSettings(pool) {
  const [rows] = await pool.query('SELECT config FROM business_settings WHERE id = 1');
  if (!rows.length) return {};
  return parseJson(rows[0].config, {});
}

exports.formatPackage = formatPackage;
exports.getBusinessSettings = getBusinessSettings;

// @desc    Get all active packages & public payment/trial settings
// @route   GET /api/packages
// @access  Public
exports.getPublicPackages = async (req, res, next) => {
  try {
    const pool = getPool();
    const [rows] = await pool.query(
      'SELECT * FROM packages WHERE isActive = 1 ORDER BY sortOrder ASC, id ASC'
    );
    const settings = await getBusinessSettings(pool);
    res.status(200).json({
      success: true,
      data: rows.map(formatPackage),
      settings,
    });
  } catch (error) {
    next(error);
  }
};
