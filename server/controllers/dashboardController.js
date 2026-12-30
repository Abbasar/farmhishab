const { getPool } = require('../config/db');

// @desc    Get dashboard summary cards and farm overview statistics
// @route   GET /api/dashboard/stats
// @access  Private
exports.getDashboardStats = async (req, res, next) => {
  try {
    const pool = getPool();
    const ownerId = req.user.id;

    const isAllScope = req.query.scope === 'all';
    const farmId = isAllScope ? null : req.farmId || null;
    const farmSpecies =
      !isAllScope && req.activeFarm?.farmType && req.activeFarm.farmType !== 'mixed'
        ? req.activeFarm.farmType.toLowerCase()
        : null;

    // 1. Animals
    let animalSql = 'SELECT * FROM animals WHERE ownerId = ?';
    const animalParams = [ownerId];
    if (farmId) {
      animalSql += ' AND farmId = ?';
      animalParams.push(farmId);
    }
    if (farmSpecies) {
      animalSql += ' AND LOWER(species) = ?';
      animalParams.push(farmSpecies);
    }
    const [animals] = await pool.query(animalSql, animalParams);
    let totalAnimals = 0;

    const speciesBreakdown = {};
    const healthStatusBreakdown = {
      healthy: 0,
      sick: 0,
      under_treatment: 0,
      quarantined: 0,
      pregnant: 0,
      lactating: 0,
    };

    animals.forEach((a) => {
      const liveCount =
        a.trackingMode === 'batch'
          ? Math.max(0, (Number(a.quantity) || 1) - (Number(a.mortalityCount) || 0))
          : 1;
      totalAnimals += liveCount;
      speciesBreakdown[a.species] = (speciesBreakdown[a.species] || 0) + liveCount;
      if (healthStatusBreakdown[a.healthStatus] !== undefined) {
        healthStatusBreakdown[a.healthStatus] += liveCount;
      }
    });

    const animalMap = {};
    animals.forEach((a) => {
      animalMap[a.id] = a;
    });

    // Vaccinations & Milk
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const milkTrendMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().split('T')[0];
      milkTrendMap[key] = 0;
    }

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const todayKey = today.toISOString().split('T')[0];
    const yesterdayKey = yesterday.toISOString().split('T')[0];

    let todayMilkYield = 0;
    let yesterdayMilkYield = 0;
    let upcomingVaccinations = [];

    if (animals.length > 0) {
      const animalIds = animals.map((a) => a.id);

      const [vacs] = await pool.query(
        'SELECT * FROM vaccinations WHERE animalId IN (?) AND nextDueDate IS NOT NULL',
        [animalIds]
      );
      vacs.forEach((v) => {
        const dueDate = new Date(v.nextDueDate);
        const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
        if (diffDays >= -7 && diffDays <= 30) {
          const a = animalMap[v.animalId];
          upcomingVaccinations.push({
            animalId: String(v.animalId),
            tagId: a?.tagId || '',
            animalName: a?.name || a?.tagId || '',
            vaccineName: v.vaccineName,
            dueDate: v.nextDueDate,
            daysRemaining: diffDays,
            isOverdue: diffDays < 0,
          });
        }
      });

      upcomingVaccinations.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));

      const [milks] = await pool.query(
        'SELECT * FROM milk_records WHERE animalId IN (?) AND date >= ?',
        [animalIds, sevenDaysAgo]
      );
      milks.forEach((record) => {
        const recDate = new Date(record.date);
        const recKey = recDate.toISOString().split('T')[0];
        const y = Number(record.totalYield) || 0;

        if (recKey === todayKey) todayMilkYield += y;
        else if (recKey === yesterdayKey) yesterdayMilkYield += y;

        if (milkTrendMap[recKey] !== undefined) {
          milkTrendMap[recKey] += y;
        }
      });
    }

    const milkTrend = Object.keys(milkTrendMap).map((dateStr) => ({
      date: dateStr,
      displayDate: new Date(dateStr).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      }),
      liters: Number(milkTrendMap[dateStr].toFixed(1)),
    }));

    // 2. Feed & Inventory alerts
    const [lowStockItems] = await pool.query(
      farmId
        ? 'SELECT * FROM inventories WHERE ownerId = ? AND farmId = ? AND stockQuantity <= minThreshold'
        : 'SELECT * FROM inventories WHERE ownerId = ? AND stockQuantity <= minThreshold',
      farmId ? [ownerId, farmId] : [ownerId]
    );

    const feedStockAlerts = {
      totalAlerts: lowStockItems.length,
      items: lowStockItems.map((item) => ({
        id: String(item.id),
        name: item.name,
        category: item.category,
        stockQuantity: Number(item.stockQuantity),
        unit: item.unit,
        minThreshold: Number(item.minThreshold),
        percentRemaining:
          Number(item.minThreshold) > 0
            ? Math.round((Number(item.stockQuantity) / Number(item.minThreshold)) * 100)
            : 0,
      })),
    };

    // 3. Financials: Current Month Profit/Loss
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const [monthTransactions] = await pool.query(
      farmId
        ? 'SELECT type, amount FROM transactions WHERE ownerId = ? AND farmId = ? AND date >= ? AND date <= ?'
        : 'SELECT type, amount FROM transactions WHERE ownerId = ? AND date >= ? AND date <= ?',
      farmId ? [ownerId, farmId, startOfMonth, endOfMonth] : [ownerId, startOfMonth, endOfMonth]
    );

    let monthlyIncome = 0;
    let monthlyExpense = 0;

    monthTransactions.forEach((tx) => {
      const amt = Number(tx.amount);
      if (tx.type === 'income') monthlyIncome += amt;
      else monthlyExpense += amt;
    });

    const monthlyProfitLoss = {
      income: Number(monthlyIncome.toFixed(2)),
      expense: Number(monthlyExpense.toFixed(2)),
      netProfit: Number((monthlyIncome - monthlyExpense).toFixed(2)),
      isProfitable: monthlyIncome >= monthlyExpense,
      currentMonthName: now.toLocaleString('default', { month: 'long', year: 'numeric' }),
    };

    // Recent 5 transactions
    const [recentRows] = await pool.query(
      farmId
        ? 'SELECT * FROM transactions WHERE ownerId = ? AND farmId = ? ORDER BY date DESC, createdAt DESC LIMIT 5'
        : 'SELECT * FROM transactions WHERE ownerId = ? ORDER BY date DESC, createdAt DESC LIMIT 5',
      farmId ? [ownerId, farmId] : [ownerId]
    );
    const recentTransactions = recentRows.map((r) => ({
      ...r,
      _id: String(r.id),
      amount: Number(r.amount),
    }));

    res.status(200).json({
      success: true,
      data: {
        summary: {
          totalAnimals,
          dailyMilkYield: {
            todayLiters: Number(todayMilkYield.toFixed(1)),
            yesterdayLiters: Number(yesterdayMilkYield.toFixed(1)),
            percentageChange:
              yesterdayMilkYield > 0
                ? Number(
                    (
                      ((todayMilkYield - yesterdayMilkYield) /
                        yesterdayMilkYield) *
                      100
                    ).toFixed(1)
                  )
                : 0,
          },
          feedStockAlertsCount: feedStockAlerts.totalAlerts,
          monthlyProfitLoss,
        },
        speciesBreakdown,
        healthStatusBreakdown,
        feedStockAlerts,
        milkTrend,
        upcomingVaccinations: upcomingVaccinations.slice(0, 5),
        recentTransactions,
      },
    });
  } catch (error) {
    next(error);
  }
};
