import React from 'react';

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendPositive,
  colorScheme = 'emerald', // emerald, slate, amber, blue, rose
  badge,
}) {
  const colorMap = {
    emerald: {
      bg: 'bg-emerald-50/70',
      border: 'border-emerald-100',
      iconBg: 'bg-emerald-500/10 text-emerald-600',
      badgeBg: 'bg-emerald-100 text-emerald-800',
    },
    slate: {
      bg: 'bg-slate-50',
      border: 'border-slate-200',
      iconBg: 'bg-slate-500/10 text-slate-700',
      badgeBg: 'bg-slate-200 text-slate-800',
    },
    amber: {
      bg: 'bg-amber-50/70',
      border: 'border-amber-100',
      iconBg: 'bg-amber-500/10 text-amber-600',
      badgeBg: 'bg-amber-100 text-amber-800',
    },
    blue: {
      bg: 'bg-sky-50/70',
      border: 'border-sky-100',
      iconBg: 'bg-sky-500/10 text-sky-600',
      badgeBg: 'bg-sky-100 text-sky-800',
    },
    rose: {
      bg: 'bg-rose-50/70',
      border: 'border-rose-100',
      iconBg: 'bg-rose-500/10 text-rose-600',
      badgeBg: 'bg-rose-100 text-rose-800',
    },
  };

  const scheme = colorMap[colorScheme] || colorMap.emerald;

  return (
    <div
      className={`rounded-2xl border ${scheme.border} bg-white p-5 shadow-xs hover:shadow-md transition duration-200`}
    >
      <div className="flex items-start justify-between">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-600">
            {title}
          </span>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
              {value}
            </span>
            {badge && (
              <span
                className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${scheme.badgeBg}`}
              >
                {badge}
              </span>
            )}
          </div>
          {subtitle && (
            <p className="mt-1 text-xs text-slate-600">{subtitle}</p>
          )}
        </div>

        {Icon && (
          <div className={`p-3 rounded-xl ${scheme.iconBg}`}>
            <Icon className="w-5 h-5" />
          </div>
        )}
      </div>

      {trend !== undefined && (
        <div className="mt-3 pt-3 border-t border-slate-100 flex items-center gap-1.5 text-xs">
          <span
            className={`font-semibold ${
              trendPositive ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {trend}
          </span>
          <span className="text-slate-600">vs yesterday</span>
        </div>
      )}
    </div>
  );
}
