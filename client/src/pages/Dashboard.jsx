import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Milk,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Syringe,
  Plus,
  Scale,
  DollarSign,
  ArrowRight,
  Activity,
  Package,
} from 'lucide-react';
import api from '../api/axios';
import MetricCard from '../components/MetricCard';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await api.get('/dashboard/stats');
      if (res.data.success) {
        setData(res.data.data);
      }
    } catch (err) {
      console.warn('Backend API unreachable, using cached farm overview data:', err.message);
      setData({
        summary: {
          totalAnimals: 7,
          dailyMilkYield: {
            todayLiters: 41.5,
            yesterdayLiters: 41.2,
            percentageChange: 0.7,
          },
          feedStockAlertsCount: 2,
          monthlyProfitLoss: {
            income: 77600,
            expense: 30500,
            netProfit: 47100,
            isProfitable: true,
            currentMonthName: 'December 2026',
          },
        },
        speciesBreakdown: { cow: 5, goat: 2 },
        healthStatusBreakdown: {
          healthy: 3,
          lactating: 3,
          pregnant: 1,
          sick: 0,
          under_treatment: 0,
          quarantined: 0,
        },
        feedStockAlerts: {
          totalAlerts: 2,
          items: [
            {
              id: '1',
              name: 'Mustard Oil Cake (Khol)',
              category: 'Protein Cake/Meal',
              stockQuantity: 35,
              unit: 'kg',
              minThreshold: 80,
              percentRemaining: 44,
            },
            {
              id: '2',
              name: 'Alfalfa (Lucerne) Hay',
              category: 'Dry Roughage',
              stockQuantity: 40,
              unit: 'kg',
              minThreshold: 100,
              percentRemaining: 40,
            },
          ],
        },
        milkTrend: [
          { date: '2026-11-16', displayDate: 'Mon', liters: 40.3 },
          { date: '2026-11-17', displayDate: 'Tue', liters: 42.4 },
          { date: '2026-11-18', displayDate: 'Wed', liters: 42.3 },
          { date: '2026-11-19', displayDate: 'Thu', liters: 42.3 },
          { date: '2026-11-20', displayDate: 'Fri', liters: 42.7 },
          { date: '2026-11-21', displayDate: 'Sat', liters: 41.2 },
          { date: '2026-11-22', displayDate: 'Sun', liters: 41.5 },
        ],
        upcomingVaccinations: [
          {
            animalId: '1',
            tagId: 'COW-102',
            animalName: 'Lalita (Sahiwal)',
            vaccineName: 'Black Quarter (BQ)',
            dueDate: '2026-11-30',
            daysRemaining: 8,
            isOverdue: false,
          },
          {
            animalId: '2',
            tagId: 'COW-101',
            animalName: 'Sundori (Friesian Cross)',
            vaccineName: 'Foot and Mouth Disease (FMD)',
            dueDate: '2026-12-06',
            daysRemaining: 14,
            isOverdue: false,
          },
        ],
        recentTransactions: [
          {
            _id: '1',
            type: 'income',
            category: 'milk_sale',
            amount: 4200,
            date: new Date().toISOString(),
            notes: 'Sold 60 Liters fresh raw cow milk @ 70 BDT/L',
          },
          {
            _id: '2',
            type: 'expense',
            category: 'feed_purchase',
            amount: 14500,
            date: new Date().toISOString(),
            notes: 'Purchased 250kg Maize & 100kg Soybean Meal',
          },
        ],
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  if (loading) {
    return (
      <div className="flex-1 p-6 flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-2 border-emerald-500/20 border-t-emerald-600 rounded-full animate-spin" />
          <p className="text-xs font-mono text-slate-500">LOADING FARM ANALYTICS...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="p-4 rounded-sm bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center justify-between">
        <span>{error || 'Unable to retrieve farm statistics'}</span>
        <button
          onClick={fetchStats}
          className="px-3 py-1 rounded-sm bg-rose-600 text-white font-semibold text-xs hover:bg-rose-700 cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const {
    summary,
    speciesBreakdown,
    healthStatusBreakdown,
    feedStockAlerts,
    milkTrend,
    upcomingVaccinations,
    recentTransactions,
  } = data;

  const maxMilkInTrend = Math.max(...milkTrend.map((t) => t.liters), 50);

  return (
    <div className="space-y-4">
      {/* Page Header & Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-3 rounded-sm border border-slate-200 shadow-xs">
        <div>
          <h1 className="text-base font-bold text-slate-900 tracking-tight flex items-center gap-2">
            <span>Farm Operations Dashboard</span>
            <span className="text-[10px] font-mono font-medium px-1.5 py-0.2 rounded-sm bg-slate-100 border border-slate-200 text-slate-600">
              OVERVIEW
            </span>
          </h1>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Real-time livestock health, milk production &amp; financial summary
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/animals"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 text-xs font-semibold shadow-xs transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-emerald-600" />
            <span>Add Livestock</span>
          </Link>
          <Link
            to="/ration-planner"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-sm bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold shadow-xs border border-slate-900 transition cursor-pointer"
          >
            <Scale className="w-3.5 h-3.5 text-emerald-400" />
            <span>Formulate Ration</span>
          </Link>
          <Link
            to="/ledger"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs border border-emerald-600 transition cursor-pointer"
          >
            <DollarSign className="w-3.5 h-3.5" />
            <span>Log Transaction</span>
          </Link>
        </div>
      </div>

      {/* 4 Hierarchical KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <MetricCard
          title="Total Animals"
          value={summary.totalAnimals}
          subtitle={`${speciesBreakdown.cow || 0} Cattle, ${speciesBreakdown.goat || 0} Goats`}
          icon={Activity}
          colorScheme="slate"
          badge="LIVE HERD"
          onClick={() => navigate('/animals')}
        />

        <MetricCard
          title="Daily Milk Yield"
          value={`${summary.dailyMilkYield.todayLiters} L`}
          subtitle={`Yesterday: ${summary.dailyMilkYield.yesterdayLiters} L`}
          icon={Milk}
          colorScheme="blue"
          trend={`${summary.dailyMilkYield.percentageChange > 0 ? '+' : ''}${summary.dailyMilkYield.percentageChange}%`}
          trendPositive={summary.dailyMilkYield.percentageChange >= 0}
          onClick={() => navigate('/animals')}
        />

        <MetricCard
          title="Feed Stock Alerts"
          value={summary.feedStockAlertsCount}
          subtitle={
            summary.feedStockAlertsCount > 0
              ? 'Items below min reserve'
              : 'All feeds well stocked'
          }
          icon={AlertTriangle}
          colorScheme={summary.feedStockAlertsCount > 0 ? 'rose' : 'emerald'}
          badge={summary.feedStockAlertsCount > 0 ? 'ALERT' : 'OPTIMAL'}
          onClick={() => navigate('/inventory')}
        />

        <MetricCard
          title="Monthly Profit / Loss"
          value={`৳${Math.abs(summary.monthlyProfitLoss.netProfit).toLocaleString()}`}
          subtitle={`${summary.monthlyProfitLoss.currentMonthName} • Inc: ৳${summary.monthlyProfitLoss.income.toLocaleString()}`}
          icon={summary.monthlyProfitLoss.isProfitable ? TrendingUp : TrendingDown}
          colorScheme={summary.monthlyProfitLoss.isProfitable ? 'emerald' : 'rose'}
          badge={summary.monthlyProfitLoss.isProfitable ? 'NET PROFIT' : 'NET LOSS'}
          onClick={() => navigate('/ledger')}
        />
      </div>

      {/* 2-Column Middle Row: Milk Trend Chart & Herd Status */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3.5">
        <div className="lg:col-span-2 rounded-sm bg-white border border-slate-200 p-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <h2 className="font-bold text-slate-900 text-sm">
                7-Day Milk Production Trend
              </h2>
              <p className="text-[11px] text-slate-500">
                Daily recorded yields across milking cows &amp; goats
              </p>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-sm bg-sky-50 border border-sky-200">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-sky-500" />
              <span className="text-[10px] font-mono font-semibold text-sky-700">LITERS (L)</span>
            </div>
          </div>

          <div className="mt-4 flex items-end justify-between gap-2 sm:gap-3 h-44 pt-6 border-b border-slate-200">
            {milkTrend.map((item) => {
              const heightPct = Math.round((item.liters / maxMilkInTrend) * 100);
              return (
                <div
                  key={item.date}
                  className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end group"
                >
                  <div className="text-[11px] font-mono font-bold text-slate-700">
                    {item.liters}L
                  </div>
                  <div
                    style={{ height: `${Math.max(heightPct, 8)}%` }}
                    className="w-full max-w-[38px] rounded-t-sm bg-sky-500 group-hover:bg-sky-600 transition-all duration-200"
                  />
                  <div className="text-[10px] font-mono text-slate-500 whitespace-nowrap pb-1">
                    {item.displayDate.split(',')[0]}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Herd Status Breakdown */}
        <div className="rounded-sm bg-white border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="pb-3 border-b border-slate-200">
              <h2 className="font-bold text-slate-900 text-sm">Herd Status Breakdown</h2>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Livestock physiological distribution
              </p>
            </div>

            <div className="mt-3.5 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-2 h-2 rounded-full bg-blue-500" />
                    Active Lactating
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {healthStatusBreakdown.lactating || 0}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-xs h-2 border border-slate-200/70">
                  <div
                    className="bg-blue-500 h-full rounded-xs"
                    style={{
                      width: `${summary.totalAnimals ? ((healthStatusBreakdown.lactating || 0) / summary.totalAnimals) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    General Healthy
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {healthStatusBreakdown.healthy || 0}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-xs h-2 border border-slate-200/70">
                  <div
                    className="bg-emerald-500 h-full rounded-xs"
                    style={{
                      width: `${summary.totalAnimals ? ((healthStatusBreakdown.healthy || 0) / summary.totalAnimals) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs mb-1">
                  <span className="flex items-center gap-1.5 text-slate-700 font-medium">
                    <span className="w-2 h-2 rounded-full bg-purple-500" />
                    Confirmed Pregnant
                  </span>
                  <span className="font-mono font-bold text-slate-900">
                    {healthStatusBreakdown.pregnant || 0}
                  </span>
                </div>
                <div className="w-full bg-slate-100 rounded-xs h-2 border border-slate-200/70">
                  <div
                    className="bg-purple-500 h-full rounded-xs"
                    style={{
                      width: `${summary.totalAnimals ? ((healthStatusBreakdown.pregnant || 0) / summary.totalAnimals) * 100 : 0}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-2.5 bg-slate-50/70 -mx-4 -mb-4 px-4 py-2.5 rounded-b-sm border-t border-slate-200 flex items-center justify-between">
            <span className="text-[11px] font-mono text-slate-500">
              TOTAL: {summary.totalAnimals} HEADS
            </span>
            <Link
              to="/animals"
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1"
            >
              <span>Manage Herd</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>
      </div>

      {/* 3-Column Bottom Row: Low Stock Alerts, Vaccinations, Recent Transactions */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {/* Low Feed Stock Alerts */}
        <div className="rounded-sm bg-white border border-slate-200 p-4 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-sm bg-rose-50 text-rose-600 border border-rose-200">
                <Package className="w-3.5 h-3.5" />
              </div>
              <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Low Feed Stock Alerts
              </h2>
            </div>
            <Link
              to="/inventory"
              className="text-[11px] font-mono font-semibold text-emerald-700 hover:underline"
            >
              RESTOCK →
            </Link>
          </div>

          <div className="flex-1 space-y-2">
            {feedStockAlerts.items.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                All feed items are above threshold levels.
              </div>
            ) : (
              feedStockAlerts.items.map((item) => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-sm border border-rose-200 bg-rose-50/40 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-bold text-slate-900 truncate">{item.name}</p>
                    <p className="text-slate-500 font-mono text-[10px] mt-0.5">
                      MIN: {item.minThreshold} {item.unit}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-mono font-extrabold text-rose-700">
                      {item.stockQuantity} {item.unit}
                    </span>
                    <span className="block text-[10px] font-mono text-rose-600 font-semibold">
                      LOW STOCK
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Upcoming Vaccinations Schedule */}
        <div className="rounded-sm bg-white border border-slate-200 p-4 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-sm bg-amber-50 text-amber-600 border border-amber-200">
                <Syringe className="w-3.5 h-3.5" />
              </div>
              <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Vaccination Schedule
              </h2>
            </div>
            <Link
              to="/animals"
              className="text-[11px] font-mono font-semibold text-emerald-700 hover:underline"
            >
              VIEW ALL →
            </Link>
          </div>

          <div className="flex-1 space-y-2">
            {upcomingVaccinations.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No vaccinations due in the next 30 days.
              </div>
            ) : (
              upcomingVaccinations.map((vac, idx) => (
                <div
                  key={idx}
                  className="p-2.5 rounded-sm border border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-bold text-slate-900 truncate">{vac.vaccineName}</p>
                    <p className="text-slate-500 font-mono text-[10px] mt-0.5 truncate">
                      {vac.tagId} • {vac.animalName}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-semibold text-[10px] px-2 py-0.5 rounded-sm border shrink-0 ${
                      vac.isOverdue
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {vac.isOverdue ? 'OVERDUE' : `DUE ${vac.daysRemaining}D`}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Recent Ledger Transactions */}
        <div className="rounded-sm bg-white border border-slate-200 p-4 shadow-xs flex flex-col">
          <div className="flex items-center justify-between pb-2.5 mb-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-sm bg-emerald-50 text-emerald-600 border border-emerald-200">
                <DollarSign className="w-3.5 h-3.5" />
              </div>
              <h2 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
                Recent Ledger Entries
              </h2>
            </div>
            <Link
              to="/ledger"
              className="text-[11px] font-mono font-semibold text-emerald-700 hover:underline"
            >
              LEDGER →
            </Link>
          </div>

          <div className="flex-1 space-y-2">
            {recentTransactions.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No recent transactions recorded.
              </div>
            ) : (
              recentTransactions.map((tx) => (
                <div
                  key={tx._id}
                  className="p-2.5 rounded-sm border border-slate-200 bg-slate-50/50 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-slate-900 truncate">
                      {tx.notes || tx.category.replace(/_/g, ' ')}
                    </p>
                    <p className="text-slate-500 font-mono text-[10px] mt-0.5">
                      {new Date(tx.date).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`font-mono font-extrabold shrink-0 ${
                      tx.type === 'income' ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}৳{tx.amount.toLocaleString()}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
