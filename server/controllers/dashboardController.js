const Animal = require('../models/Animal');
const Inventory = require('../models/Inventory');
const Transaction = require('../models/Transaction');

// @desc    Get dashboard summary cards and farm overview statistics
// @route   GET /api/dashboard/stats
// @access  Private
exports.getDashboardStats = async (req, res, next) => {
  try {
    const ownerId = req.user.id;

    // 1. Animals stats
    const animals = await Animal.find({ owner: ownerId });
    const totalAnimals = animals.length;

    const speciesBreakdown = {};
    const healthStatusBreakdown = {
      healthy: 0,
      sick: 0,
      under_treatment: 0,
      quarantined: 0,
      pregnant: 0,
      lactating: 0,
    };

    let upcomingVaccinations = [];
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(today.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    // Track milk records across last 7 days
    const milkTrendMap = {};
    for (let i = 0; i < 7; i++) {
      const d = new Date(sevenDaysAgo);
      d.setDate(d.getDate() + i);
      const key = d.toISOString().split('T')[0];
      milkTrendMap[key] = 0;
    }

    let todayMilkYield = 0;
    let yesterdayMilkYield = 0;

    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    const todayKey = today.toISOString().split('T')[0];
    const yesterdayKey = yesterday.toISOString().split('T')[0];

    animals.forEach((animal) => {
      // Species count
      speciesBreakdown[animal.species] = (speciesBreakdown[animal.species] || 0) + 1;

      // Health status count
      if (healthStatusBreakdown[animal.healthStatus] !== undefined) {
        healthStatusBreakdown[animal.healthStatus]++;
      }

      // Vaccination check
      if (animal.vaccinationHistory && animal.vaccinationHistory.length > 0) {
        animal.vaccinationHistory.forEach((v) => {
          if (v.nextDueDate) {
            const dueDate = new Date(v.nextDueDate);
            const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
            if (diffDays >= -7 && diffDays <= 30) {
              upcomingVaccinations.push({
                animalId: animal._id,
                tagId: animal.tagId,
                animalName: animal.name || animal.tagId,
                vaccineName: v.vaccineName,
                dueDate: v.nextDueDate,
                daysRemaining: diffDays,
                isOverdue: diffDays < 0,
              });
            }
          }
        });
      }

      // Milk records processing
      if (animal.milkProduction && animal.milkProduction.length > 0) {
        animal.milkProduction.forEach((record) => {
          const recDate = new Date(record.date);
          const recKey = recDate.toISOString().split('T')[0];

          if (recKey === todayKey) {
            todayMilkYield += record.totalYield || 0;
          } else if (recKey === yesterdayKey) {
            yesterdayMilkYield += record.totalYield || 0;
          }

          if (milkTrendMap[recKey] !== undefined) {
            milkTrendMap[recKey] += record.totalYield || 0;
          }
        });
      }
    });

    // Sort vaccinations by due date
    upcomingVaccinations.sort(
      (a, b) => new Date(a.dueDate) - new Date(b.dueDate)
    );

    // Format milk trend array for charts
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
    const allInventory = await Inventory.find({ owner: ownerId });
    const lowStockItems = allInventory.filter(
      (item) => item.stockQuantity <= item.minThreshold
    );
    const feedStockAlerts = {
      totalAlerts: lowStockItems.length,
      items: lowStockItems.map((item) => ({
        id: item._id,
        name: item.name,
        category: item.category,
        stockQuantity: item.stockQuantity,
        unit: item.unit,
        minThreshold: item.minThreshold,
        percentRemaining:
          item.minThreshold > 0
            ? Math.round((item.stockQuantity / item.minThreshold) * 100)
            : 0,
      })),
    };

    // 3. Financials: Current Month Profit/Loss
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const monthTransactions = await Transaction.find({
      owner: ownerId,
      date: { $gte: startOfMonth, $lte: endOfMonth },
    });

    let monthlyIncome = 0;
    let monthlyExpense = 0;

    monthTransactions.forEach((tx) => {
      if (tx.type === 'income') {
        monthlyIncome += tx.amount;
      } else {
        monthlyExpense += tx.amount;
      }
    });

    const monthlyProfitLoss = {
      income: Number(monthlyIncome.toFixed(2)),
      expense: Number(monthlyExpense.toFixed(2)),
      netProfit: Number((monthlyIncome - monthlyExpense).toFixed(2)),
      isProfitable: monthlyIncome >= monthlyExpense,
      currentMonthName: now.toLocaleString('default', { month: 'long', year: 'numeric' }),
    };

    // Recent 5 transactions
    const recentTransactions = await Transaction.find({ owner: ownerId })
      .sort({ date: -1, createdAt: -1 })
      .limit(5);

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
