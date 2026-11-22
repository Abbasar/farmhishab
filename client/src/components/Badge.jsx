import React from 'react';

export default function Badge({ type, value }) {
  let style = 'bg-slate-100 text-slate-700 border-slate-200';

  const normalized = String(value || '').toLowerCase();

  if (type === 'health') {
    switch (normalized) {
      case 'healthy':
        style = 'bg-emerald-50 text-emerald-700 border-emerald-200';
        break;
      case 'lactating':
        style = 'bg-blue-50 text-blue-700 border-blue-200';
        break;
      case 'pregnant':
        style = 'bg-purple-50 text-purple-700 border-purple-200';
        break;
      case 'sick':
        style = 'bg-rose-50 text-rose-700 border-rose-200';
        break;
      case 'under_treatment':
        style = 'bg-amber-50 text-amber-700 border-amber-200';
        break;
      case 'quarantined':
        style = 'bg-red-100 text-red-800 border-red-300';
        break;
      default:
        style = 'bg-slate-100 text-slate-700 border-slate-200';
    }
  } else if (type === 'species') {
    switch (normalized) {
      case 'cow':
        style = 'bg-emerald-50 text-emerald-800 border-emerald-200';
        break;
      case 'buffalo':
        style = 'bg-slate-100 text-slate-800 border-slate-300';
        break;
      case 'goat':
        style = 'bg-amber-50 text-amber-800 border-amber-200';
        break;
      case 'sheep':
        style = 'bg-sky-50 text-sky-800 border-sky-200';
        break;
      case 'poultry':
        style = 'bg-orange-50 text-orange-800 border-orange-200';
        break;
      default:
        style = 'bg-slate-100 text-slate-700 border-slate-200';
    }
  } else if (type === 'transaction') {
    if (normalized === 'income') {
      style = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    } else {
      style = 'bg-rose-50 text-rose-700 border-rose-200';
    }
  } else if (type === 'stock') {
    if (normalized === 'low') {
      style = 'bg-rose-50 text-rose-700 border-rose-200 animate-pulse';
    } else {
      style = 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
  }

  const formatText = (text) => {
    return text.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${style}`}
    >
      {formatText(value)}
    </span>
  );
}
