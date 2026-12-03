import { Download, FileJson, Trash2, ClipboardList } from 'lucide-react';
import type { DecisionLogEntry } from '../types';
import { formatPct, formatPrice, formatUsd } from '../lib/format';

interface DecisionLogPanelProps {
  entries: DecisionLogEntry[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
}

export function DecisionLogPanel({ entries, onDelete, onClearAll }: DecisionLogPanelProps) {
  const exportJson = () => {
    const blob = new Blob([JSON.stringify(entries, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rangeguard-lp-decisions-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportCsv = () => {
    const headers = [
      'savedAt',
      'poolName',
      'dexName',
      'poolAddress',
      'timeframe',
      'depositUsd',
      'minPrice',
      'maxPrice',
      'feeTierPercent',
      'capitalEfficiency',
      'timeInRangePct',
      'totalFeesEarnedUsd',
      'finalIlUsd',
      'netVsHodlUsd',
      'netVsHodlPercent',
      'riskScore',
      'note',
    ];
    const rows = entries.map((e) =>
      headers
        .map((h) => {
          const val = String((e as unknown as Record<string, unknown>)[h] ?? '');
          return `"${val.replace(/"/g, '""')}"`;
        })
        .join(','),
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rangeguard-lp-decisions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <ClipboardList className="h-4 w-4 text-emerald-400" />
            Auditable LP Position Decision Log
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Compare saved range simulations, risk scores, and assumptions side by side for treasury or personal review.
          </p>
        </div>

        {entries.length > 0 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <Download className="h-3.5 w-3.5 text-emerald-400" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={exportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <FileJson className="h-3.5 w-3.5 text-cyan-400" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-xs text-rose-300 hover:bg-rose-500/20"
            >
              Clear All
            </button>
          </div>
        )}
      </div>

      {entries.length === 0 ? (
        <div className="py-14 text-center text-sm text-slate-400">
          No LP simulations saved yet. Configure a pool range on the{' '}
          <strong className="text-slate-200">LP Planner &amp; Backtester</strong> tab and click{' '}
          <strong className="text-emerald-300">Log Plan</strong> to record an auditable snapshot.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <th className="py-2 pr-3 font-medium">Saved</th>
                <th className="px-2 py-2 font-medium">Pool &amp; DEX</th>
                <th className="px-2 py-2 text-right font-medium">Deposit</th>
                <th className="px-2 py-2 font-medium">Range</th>
                <th className="px-2 py-2 text-right font-medium">In-Range</th>
                <th className="px-2 py-2 text-right font-medium">Fees</th>
                <th className="px-2 py-2 text-right font-medium">IL</th>
                <th className="px-2 py-2 text-right font-medium">Net vs HODL</th>
                <th className="px-2 py-2 font-medium">Note</th>
                <th className="py-2 pl-2 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {entries.map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-800/30">
                  <td className="font-mono-num py-2.5 pr-3 text-[11px] text-slate-400">
                    {new Date(entry.savedAt).toLocaleString()}
                  </td>
                  <td className="px-2 py-2.5">
                    <div className="font-semibold text-slate-100">{entry.poolName}</div>
                    <div className="text-[11px] text-slate-400">
                      {entry.dexName} · {entry.timeframe} · {entry.feeTierPercent.toFixed(2)}%
                    </div>
                  </td>
                  <td className="font-mono-num px-2 py-2.5 text-right text-slate-200">
                    {formatUsd(entry.depositUsd)}
                  </td>
                  <td className="font-mono-num px-2 py-2.5 text-[11px] text-slate-300">
                    {entry.isFullRange
                      ? 'Full Range (1.0×)'
                      : `${formatPrice(entry.minPrice)} – ${formatPrice(entry.maxPrice)} (${entry.capitalEfficiency.toFixed(1)}×)`}
                  </td>
                  <td className="font-mono-num px-2 py-2.5 text-right text-slate-200">
                    {entry.timeInRangePct.toFixed(1)}%
                  </td>
                  <td className="font-mono-num px-2 py-2.5 text-right text-emerald-400">
                    +{formatUsd(entry.totalFeesEarnedUsd)}
                  </td>
                  <td className="font-mono-num px-2 py-2.5 text-right text-rose-400">
                    {formatUsd(entry.finalIlUsd, true)}
                  </td>
                  <td
                    className={`font-mono-num px-2 py-2.5 text-right font-semibold ${
                      entry.netVsHodlUsd >= 0 ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {formatUsd(entry.netVsHodlUsd, true)} ({formatPct(entry.netVsHodlPercent)})
                  </td>
                  <td className="max-w-[200px] truncate px-2 py-2.5 text-slate-400" title={entry.note}>
                    {entry.note || '—'}
                  </td>
                  <td className="py-2.5 pl-2 text-right">
                    <button
                      type="button"
                      onClick={() => onDelete(entry.id)}
                      className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-rose-400"
                      title="Delete entry"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
