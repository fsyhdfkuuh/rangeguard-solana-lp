import { useState } from 'react';
import {
  Award,
  BookmarkPlus,
  Calculator,
  Check,
  ExternalLink,
  Layers,
  ShieldAlert,
  SlidersHorizontal,
  Wallet,
} from 'lucide-react';
import type {
  LpSimulationParams,
  LpSimulationResult,
  PoolSummary,
  SolanaWalletState,
  TimeframeOption,
} from '../types';
import type { RangeStrategyComparison } from '../lib/lpMath';
import {
  formatCompactUsd,
  formatPct,
  formatPrice,
  formatTokenAmount,
  formatUsd,
  getDexPoolUrl,
  getSolscanUrl,
} from '../lib/format';

interface PositionPlannerProps {
  pool: PoolSummary;
  params: LpSimulationParams;
  result: LpSimulationResult;
  strategyComparison: RangeStrategyComparison[];
  timeframe: TimeframeOption;
  wallet: SolanaWalletState | null;
  onParamsChange: (patch: Partial<LpSimulationParams>) => void;
  onTimeframeChange: (tf: TimeframeOption) => void;
  onSaveDecision: (note: string) => void;
}

const RANGE_PRESETS: Array<{
  label: string;
  downPct: number;
  upPct: number;
  fullRange?: boolean;
}> = [
  { label: 'Tight ±5%', downPct: -5, upPct: 5 },
  { label: 'Balanced ±15%', downPct: -15, upPct: 15 },
  { label: 'Wide ±35%', downPct: -35, upPct: 35 },
  { label: 'Bullish -15/+40%', downPct: -15, upPct: 40 },
  { label: 'Full Range (V2)', downPct: -99, upPct: 9900, fullRange: true },
];

export function PositionPlanner({
  pool,
  params,
  result,
  strategyComparison,
  timeframe,
  wallet,
  onParamsChange,
  onTimeframeChange,
  onSaveDecision,
}: PositionPlannerProps) {
  const [note, setNote] = useState('');
  const [savedToast, setSavedToast] = useState(false);

  const downPctFromSpot =
    params.entryPrice > 0 ? ((params.minPrice - params.entryPrice) / params.entryPrice) * 100 : 0;
  const upPctFromSpot =
    params.entryPrice > 0 ? ((params.maxPrice - params.entryPrice) / params.entryPrice) * 100 : 0;

  const handleApplyPreset = (preset: (typeof RANGE_PRESETS)[number]) => {
    if (preset.fullRange) {
      onParamsChange({ isFullRange: true });
      return;
    }
    const minPrice = Number((params.entryPrice * (1 + preset.downPct / 100)).toPrecision(6));
    const maxPrice = Number((params.entryPrice * (1 + preset.upPct / 100)).toPrecision(6));
    onParamsChange({ isFullRange: false, minPrice, maxPrice });
  };

  const handleSave = () => {
    onSaveDecision(note.trim());
    setNote('');
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2200);
  };

  const walletSuggestedDeposit =
    wallet && wallet.totalKnownValueUsd > 20
      ? Math.round(wallet.totalKnownValueUsd * 0.5)
      : null;

  const beatsHodl = result.netVsHodlUsd >= 0;

  return (
    <section className="space-y-4">
      {/* Top 6 KPI Summary Cards */}
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <div
          className={`rounded-xl border p-3.5 ${
            beatsHodl
              ? 'border-emerald-500/35 bg-emerald-500/[0.07]'
              : 'border-rose-500/35 bg-rose-500/[0.07]'
          }`}
        >
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Net LP vs HODL ({timeframe})
          </div>
          <div
            className={`font-mono-num mt-1 text-lg font-bold ${
              beatsHodl ? 'text-emerald-300' : 'text-rose-300'
            }`}
          >
            {formatUsd(result.netVsHodlUsd, true)}
          </div>
          <div className="font-mono-num mt-0.5 text-xs text-slate-300">
            {formatPct(result.netVsHodlPercent)} ({formatPct(result.annualizedNetAprVsHodlPct)} ann.)
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Est. Fee Income
          </div>
          <div className="font-mono-num mt-1 text-lg font-bold text-emerald-400">
            +{formatUsd(result.totalFeesEarnedUsd)}
          </div>
          <div className="font-mono-num mt-0.5 text-xs text-slate-400">
            ~{formatUsd(result.estimatedDailyFeesAtCurrentVolUsd)}/day ({result.estimatedGrossFeeAprPct.toFixed(1)}% gross)
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Concentrated IL
          </div>
          <div className="font-mono-num mt-1 text-lg font-bold text-rose-400">
            {formatUsd(result.finalIlUsd, true)}
          </div>
          <div className="font-mono-num mt-0.5 text-xs text-slate-400">
            {formatPct(result.finalIlPercent)} vs HODL · Costs {formatUsd(result.executionCostsUsd)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Time In Range
          </div>
          <div
            className={`font-mono-num mt-1 text-lg font-bold ${
              result.timeInRangePct >= 70
                ? 'text-emerald-300'
                : result.timeInRangePct >= 40
                  ? 'text-amber-300'
                  : 'text-rose-300'
            }`}
          >
            {result.timeInRangePct.toFixed(1)}%
          </div>
          <div className="font-mono-num mt-0.5 text-xs text-slate-400">
            {result.inRangeCandles} / {result.totalCandles} OHLCV bars active
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Capital Efficiency
          </div>
          <div className="font-mono-num mt-1 text-lg font-bold text-cyan-300">
            {result.capitalEfficiency.toFixed(2)}×
          </div>
          <div className="font-mono-num mt-0.5 text-xs text-slate-400">
            Active Fee Share: {result.effectiveFeeSharePct.toFixed(4)}%
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-3.5">
          <div className="text-[11px] font-medium uppercase tracking-wider text-slate-400">
            Realized Vol / Max DD
          </div>
          <div className="font-mono-num mt-1 text-lg font-bold text-amber-300">
            {result.realizedAnnualizedVolPct.toFixed(0)}% σ
          </div>
          <div className="font-mono-num mt-0.5 text-xs text-slate-400">
            Max DD: -{result.maxDrawdownPct.toFixed(1)}% · BE Vol/TVL:{' '}
            {result.breakEvenDailyVolToTvl !== null
              ? `${result.breakEvenDailyVolToTvl.toFixed(2)}×`
              : '—'}
          </div>
        </div>
      </div>

      {/* Main Controls + Stress Test Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        {/* Left: Position Sizing & Risk Controls (5 cols) */}
        <div className="space-y-4 rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-4 xl:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-white">
                Position Sizer &amp; Range Controls
              </h3>
            </div>
            <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-slate-950 p-0.5 text-[11px]">
              {(['7d', '14d', '30d', '90d'] as TimeframeOption[]).map((tf) => (
                <button
                  key={tf}
                  type="button"
                  onClick={() => onTimeframeChange(tf)}
                  className={`rounded px-2 py-0.5 font-medium uppercase transition ${
                    timeframe === tf
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tf}
                </button>
              ))}
            </div>
          </div>

          {/* Deposit Capital */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label className="font-medium text-slate-300">Deposit Capital (USD)</label>
              <div className="flex items-center gap-1">
                {[1000, 5000, 10000, 50000].map((amt) => (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => onParamsChange({ depositUsd: amt })}
                    className={`font-mono-num rounded border px-1.5 py-0.5 text-[10px] transition ${
                      params.depositUsd === amt
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    ${amt >= 1000 ? `${amt / 1000}k` : amt}
                  </button>
                ))}
                {walletSuggestedDeposit && (
                  <button
                    type="button"
                    onClick={() => onParamsChange({ depositUsd: walletSuggestedDeposit })}
                    className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-1.5 py-0.5 text-[10px] font-medium text-cyan-200 hover:bg-cyan-500/20"
                  >
                    <Wallet className="h-2.5 w-2.5" />
                    50% Wallet ({formatCompactUsd(walletSuggestedDeposit)})
                  </button>
                )}
              </div>
            </div>
            <input
              type="number"
              min={10}
              step={100}
              value={params.depositUsd}
              onChange={(e) =>
                onParamsChange({ depositUsd: Math.max(10, Number(e.target.value) || 0) })
              }
              className="font-mono-num w-full rounded-lg border border-slate-700/80 bg-slate-950 px-3 py-2 text-sm text-white focus:border-emerald-500/60 focus:outline-none"
            />
            {/* Required Token Split Bar */}
            <div className="mt-2 rounded-lg border border-slate-800/80 bg-slate-950/70 p-2.5 text-xs">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Required Deposit Split at {formatPrice(params.entryPrice)}</span>
                <span className="font-mono-num text-slate-300">
                  {result.initialBaseSharePct.toFixed(1)}% {pool.baseToken.symbol} /{' '}
                  {result.initialQuoteSharePct.toFixed(1)}% {pool.quoteToken.symbol}
                </span>
              </div>
              <div className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-slate-800">
                <div
                  className="bg-cyan-400"
                  style={{ width: `${result.initialBaseSharePct}%` }}
                />
                <div
                  className="bg-emerald-400"
                  style={{ width: `${result.initialQuoteSharePct}%` }}
                />
              </div>
              <div className="font-mono-num mt-1.5 flex justify-between text-[11px] text-slate-300">
                <span>
                  {formatTokenAmount(result.initialBaseAmount)} {pool.baseToken.symbol}
                </span>
                <span>
                  {formatTokenAmount(result.initialQuoteAmount / Math.max(1e-9, pool.quotePriceUsd))}{' '}
                  {pool.quoteToken.symbol}
                </span>
              </div>
            </div>
          </div>

          {/* Range Presets & Bounds */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-xs">
              <label className="font-medium text-slate-300">CLMM Price Range Bounds</label>
              <span className="font-mono-num text-[11px] text-slate-400">
                Spot: {formatPrice(params.entryPrice)}
              </span>
            </div>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {RANGE_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => handleApplyPreset(preset)}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                    (preset.fullRange && params.isFullRange) ||
                    (!preset.fullRange &&
                      !params.isFullRange &&
                      Math.abs(downPctFromSpot - preset.downPct) < 1 &&
                      Math.abs(upPctFromSpot - preset.upPct) < 1)
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                      : 'border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>

            {!params.isFullRange && (
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Min Price (USD)</span>
                    <span className="font-mono-num text-rose-400">{formatPct(downPctFromSpot)}</span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={Number(params.minPrice.toPrecision(6))}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (v > 0 && v < params.maxPrice) onParamsChange({ minPrice: v });
                    }}
                    className="font-mono-num w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
                <div>
                  <div className="mb-1 flex justify-between text-[11px] text-slate-400">
                    <span>Max Price (USD)</span>
                    <span className="font-mono-num text-emerald-400">{formatPct(upPctFromSpot)}</span>
                  </div>
                  <input
                    type="number"
                    step="any"
                    value={Number(params.maxPrice.toPrecision(6))}
                    onChange={(e) => {
                      const v = Number(e.target.value);
                      if (v > params.minPrice) onParamsChange({ maxPrice: v });
                    }}
                    className="font-mono-num w-full rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-white focus:border-emerald-500/60 focus:outline-none"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Transparent Risk & Cost Assumptions */}
          <div className="rounded-lg border border-slate-800/80 bg-slate-950/60 p-3">
            <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-300">
              <Calculator className="h-3.5 w-3.5 text-cyan-400" />
              Transparent Fee &amp; Execution Assumptions
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <label className="mb-1 block text-[10px] text-slate-400">Fee Tier (%)</label>
                <select
                  value={params.feeTierPercent}
                  onChange={(e) => onParamsChange({ feeTierPercent: Number(e.target.value) })}
                  className="font-mono-num w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                >
                  {[0.01, 0.04, 0.05, 0.2, 0.25, 0.3, 1.0].map((f) => (
                    <option key={f} value={f}>
                      {f.toFixed(2)}%
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  className="mb-1 block text-[10px] text-slate-400"
                  title="Average concentration of competing LPs in this pool (prevents inflated APRs)"
                >
                  Peer k_pool (×)
                </label>
                <input
                  type="number"
                  min={1}
                  max={25}
                  step={0.5}
                  disabled={params.isFullRange}
                  value={params.isFullRange ? 1 : params.peerConcentrationFactor}
                  onChange={(e) =>
                    onParamsChange({
                      peerConcentrationFactor: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="font-mono-num w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100 disabled:opacity-50"
                />
              </div>
              <div>
                <label className="mb-1 block text-[10px] text-slate-400">Slippage (bps)</label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  step={5}
                  value={params.executionSlippageBps}
                  onChange={(e) =>
                    onParamsChange({
                      executionSlippageBps: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="font-mono-num w-full rounded border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-slate-100"
                />
              </div>
            </div>
          </div>

          {/* Save to Decision Log + Deep Links */}
          <div className="space-y-2 border-t border-slate-800 pt-3">
            <div className="flex gap-2">
              <input
                type="text"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Decision thesis / risk note (optional)..."
                className="flex-1 rounded-lg border border-slate-700/80 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25"
              >
                {savedToast ? <Check className="h-3.5 w-3.5" /> : <BookmarkPlus className="h-3.5 w-3.5" />}
                {savedToast ? 'Saved!' : 'Log Plan'}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              <a
                href={getDexPoolUrl(
                  pool.dexId,
                  pool.address,
                  pool.baseToken.address,
                  pool.quoteToken.address,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-200"
              >
                <Layers className="h-3 w-3 text-emerald-400" />
                Open on {pool.dexName}
                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
              </a>
              <a
                href={getSolscanUrl(pool.address, 'account')}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-slate-300 hover:text-white"
              >
                Solscan Pool
                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
              </a>
              <a
                href={`https://www.geckoterminal.com/solana/pools/${pool.address}?utm_source=rangeguard&utm_medium=referral`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 rounded border border-slate-800 bg-slate-900/70 px-2.5 py-1 text-lime-300 hover:text-lime-200"
              >
                GeckoTerminal
                <ExternalLink className="h-2.5 w-2.5 opacity-70" />
              </a>
            </div>
          </div>
        </div>

        {/* Right: Exact Price Shock Stress-Test Matrix (7 cols) */}
        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-4 xl:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <ShieldAlert className="h-4 w-4 text-amber-400" />
                Instant Price-Shock Stress Test (Exact CLMM Payoff)
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Shows exact token conversion, IL vs HODL, and days of current volume fees required to break even on each shock
              </p>
            </div>
            <span className="font-mono-num rounded border border-slate-800 bg-slate-950 px-2 py-1 text-[11px] text-slate-300">
              Deposit: {formatUsd(params.depositUsd)}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[580px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-2 font-medium">Shock</th>
                  <th className="px-2 py-2 text-right font-medium">Target Price</th>
                  <th className="px-2 py-2 font-medium">Position State</th>
                  <th className="px-2 py-2 text-right font-medium">LP Value</th>
                  <th className="px-2 py-2 text-right font-medium">HODL Value</th>
                  <th className="px-2 py-2 text-right font-medium">IL ($)</th>
                  <th className="px-2 py-2 text-right font-medium">IL (%)</th>
                  <th className="py-2 pl-2 text-right font-medium">Fee Break-Even</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {result.stressTests.map((row) => {
                  const isSpot = row.shockPercent === 0;
                  const outOfRange = row.status !== 'In Range';
                  return (
                    <tr
                      key={row.shockPercent}
                      className={isSpot ? 'bg-slate-800/40 font-medium' : 'hover:bg-slate-800/25'}
                    >
                      <td
                        className={`font-mono-num py-2 pr-2 font-semibold ${
                          row.shockPercent > 0
                            ? 'text-emerald-400'
                            : row.shockPercent < 0
                              ? 'text-rose-400'
                              : 'text-slate-200'
                        }`}
                      >
                        {row.shockPercent > 0 ? `+${row.shockPercent}%` : `${row.shockPercent}%`}
                      </td>
                      <td className="font-mono-num px-2 py-2 text-right text-slate-200">
                        {formatPrice(row.targetPrice)}
                      </td>
                      <td className="px-2 py-2">
                        <span
                          className={`inline-block rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            outOfRange
                              ? 'border border-amber-500/30 bg-amber-500/10 text-amber-300'
                              : 'border border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          {row.status}
                        </span>
                      </td>
                      <td className="font-mono-num px-2 py-2 text-right text-slate-200">
                        {formatUsd(row.lpValueUsd)}
                      </td>
                      <td className="font-mono-num px-2 py-2 text-right text-slate-400">
                        {formatUsd(row.hodlValueUsd)}
                      </td>
                      <td
                        className={`font-mono-num px-2 py-2 text-right ${
                          row.ilUsd < -0.01 ? 'text-rose-400' : 'text-slate-400'
                        }`}
                      >
                        {formatUsd(row.ilUsd, true)}
                      </td>
                      <td
                        className={`font-mono-num px-2 py-2 text-right ${
                          row.ilPercent < -0.01 ? 'text-rose-400' : 'text-slate-400'
                        }`}
                      >
                        {formatPct(row.ilPercent)}
                      </td>
                      <td className="font-mono-num py-2 pl-2 text-right text-slate-300">
                        {row.daysOfFeesToBreakEven === null
                          ? '—'
                          : row.daysOfFeesToBreakEven === 0
                            ? '0d'
                            : `${row.daysOfFeesToBreakEven.toFixed(1)}d`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Automatic 4-Strategy CLMM Range Comparison Matrix */}
      {strategyComparison.length > 0 && (
        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div>
              <h3 className="flex items-center gap-1.5 text-sm font-semibold text-white">
                <Award className="h-4 w-4 text-emerald-400" />
                Auto-Compare All 4 Range Widths on Real {timeframe.toUpperCase()} OHLCV History
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Click any strategy row to load its bounds &amp; charts instantly — compares Fee Income vs Concentrated IL across identical market history
              </p>
            </div>
            <span className="font-mono-num rounded border border-slate-800 bg-slate-950 px-2 py-0.5 text-[11px] text-slate-300">
              {pool.name} · {pool.dexName}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800/80 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="py-2 pr-3 font-medium">Range Strategy</th>
                  <th className="px-2 py-2 text-right font-medium">Capital Eff.</th>
                  <th className="px-2 py-2 text-right font-medium">Time In Range</th>
                  <th className="px-2 py-2 text-right font-medium">Est. Fees</th>
                  <th className="px-2 py-2 text-right font-medium">Concentrated IL</th>
                  <th className="px-2 py-2 text-right font-medium">Max DD</th>
                  <th className="py-2 pl-2 text-right font-medium">Net vs HODL ({timeframe})</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/50">
                {strategyComparison.map((row) => {
                  const isActive =
                    (row.isFullRange && params.isFullRange) ||
                    (!row.isFullRange &&
                      !params.isFullRange &&
                      Math.abs(downPctFromSpot - row.downPct) < 1 &&
                      Math.abs(upPctFromSpot - row.upPct) < 1);

                  return (
                    <tr
                      key={row.id}
                      onClick={() =>
                        handleApplyPreset({
                          label: row.label,
                          downPct: row.downPct,
                          upPct: row.upPct,
                          fullRange: row.isFullRange,
                        })
                      }
                      className={`cursor-pointer transition ${
                        isActive
                          ? 'bg-emerald-500/10 hover:bg-emerald-500/15'
                          : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-100">{row.label}</span>
                          {row.isBest && (
                            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                              <Award className="h-2.5 w-2.5" />
                              Best Historical
                            </span>
                          )}
                          {isActive && (
                            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[10px] font-medium text-cyan-300">
                              Selected
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="font-mono-num px-2 py-2.5 text-right text-cyan-300">
                        {row.capitalEfficiency.toFixed(2)}×
                      </td>
                      <td className="font-mono-num px-2 py-2.5 text-right text-slate-200">
                        {row.timeInRangePct.toFixed(1)}%
                      </td>
                      <td className="font-mono-num px-2 py-2.5 text-right text-emerald-400">
                        +{formatUsd(row.totalFeesEarnedUsd)}
                      </td>
                      <td className="font-mono-num px-2 py-2.5 text-right text-rose-400">
                        {formatUsd(row.finalIlUsd, true)}
                      </td>
                      <td className="font-mono-num px-2 py-2.5 text-right text-slate-300">
                        -{row.maxDrawdownPct.toFixed(1)}%
                      </td>
                      <td
                        className={`font-mono-num py-2.5 pl-2 text-right font-bold ${
                          row.netVsHodlUsd >= 0 ? 'text-emerald-300' : 'text-rose-300'
                        }`}
                      >
                        {formatUsd(row.netVsHodlUsd, true)} ({formatPct(row.netVsHodlPercent)})
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
