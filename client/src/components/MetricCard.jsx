import React from 'react';
import { ChevronRight } from 'lucide-react';

export default function MetricCard({
  title,
  value,
  subtitle,
  icon: Icon,
  trend,
  trendPositive,
  colorScheme = 'emerald', // emerald, slate, amber, blue, rose
  badge,
  onClick,
}) {
  const colorMap = {
    emerald: {
      iconText: 'text-emerald-600',
      badgeBg: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
      valueText: 'text-slate-900',
    },
    slate: {
      iconText: 'text-slate-800',
      badgeBg: 'bg-slate-100 text-slate-700 border-slate-200',
      dot: 'bg-slate-500',
      valueText: 'text-slate-900',
    },
    amber: {
      iconText: 'text-amber-600',
      badgeBg: 'bg-amber-50 text-amber-800 border-amber-200',
      dot: 'bg-amber-500',
      valueText: 'text-slate-900',
    },
    blue: {
      iconText: 'text-sky-600',
      badgeBg: 'bg-sky-50 text-sky-700 border-sky-200',
      dot: 'bg-sky-500',
      valueText: 'text-slate-900',
    },
    rose: {
      iconText: 'text-rose-600',
      badgeBg: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
      valueText: 'text-rose-700',
    },
  };

  const scheme = colorMap[colorScheme] || colorMap.emerald;

  return (
    <div
      onClick={onClick}
      className="bg-white p-3.5 rounded-sm border border-slate-200 shadow-xs flex flex-col justify-between hover:border-slate-400 hover:shadow-md transition-all cursor-pointer select-none group"
    >
      <div>
        <div className="flex items-center justify-between text-slate-500 mb-1">
          <span className="text-xs uppercase tracking-wider flex items-center gap-1.5 min-w-0">
            {Icon && <Icon className={`w-4 h-4 shrink-0 ${scheme.iconText}`} />}
            <span className="font-extrabold text-slate-900 text-xs truncate">
              {title}
            </span>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            {badge && (
              <span
                className={`text-[10px] font-mono font-semibold px-1.5 py-0.5 rounded-sm border ${scheme.badgeBg}`}
              >
                {badge}
              </span>
            )}
            <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-800 group-hover:translate-x-0.5 transition-all" />
          </div>
        </div>

        <p className={`text-2xl font-mono font-black mt-1 tracking-tight ${scheme.valueText}`}>
          {value}
        </p>
      </div>

      {/* Full-bleed Tinted Footer Sub-strip */}
      {(subtitle || trend !== undefined) && (
        <div className="mt-3 pt-2.5 space-y-1 bg-slate-50/70 -mx-3.5 -mb-3.5 p-3 rounded-b-sm border-t border-slate-200">
          {subtitle && (
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 font-medium flex items-center gap-1.5 truncate">
                <span className={`w-2 h-2 rounded-full shrink-0 inline-block ${scheme.dot}`} />
                <span className="truncate">{subtitle}</span>
              </span>
              {trend !== undefined && (
                <span
                  className={`font-mono font-bold shrink-0 ${
                    trendPositive ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {trend}
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
