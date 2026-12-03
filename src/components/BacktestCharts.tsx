import { useState } from 'react';
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  LineChart,
  ReferenceArea,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3, ExternalLink, Info } from 'lucide-react';
import type { LpSimulationParams, LpSimulationResult, PoolSummary } from '../types';
import { formatCompactUsd, formatPrice, formatUsd } from '../lib/format';

interface BacktestChartsProps {
  pool: PoolSummary;
  params: LpSimulationParams;
  result: LpSimulationResult;
  loadingOhlcv: boolean;
}

export function BacktestCharts({
  pool,
  params,
  result,
  loadingOhlcv,
}: BacktestChartsProps) {
  const [pnlView, setPnlView] = useState<'value' | 'fees_vs_il'>('value');

  const series = result.series;
  const startPrice = series[0]?.price ?? params.entryPrice;
  const scale = params.entryPrice > 0 && startPrice > 0 ? startPrice / params.entryPrice : 1;
  const bandMin = params.isFullRange ? null : params.minPrice * scale;
  const bandMax = params.isFullRange ? null : params.maxPrice * scale;

  const prices = series.map((s) => s.price);
  const rawMin = prices.length ? Math.min(...prices) : params.entryPrice * 0.8;
  const rawMax = prices.length ? Math.max(...prices) : params.entryPrice * 1.2;
  const yMin = Math.min(rawMin, bandMin ?? rawMin) * 0.96;
  const yMax = Math.max(rawMax, bandMax ?? rawMax) * 1.04;

  if (loadingOhlcv && series.length === 0) {
    return (
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="h-[340px] animate-pulse rounded-xl border border-slate-800 bg-[#0c1220] p-4" />
        <div className="h-[340px] animate-pulse rounded-xl border border-slate-800 bg-[#0c1220] p-4" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Chart 1: Price vs LP Range Band */}
        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-200">
                <BarChart3 className="h-3.5 w-3.5 text-emerald-400" />
                Historical Price &amp; Active CLMM Range Band
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Green band shows your exact % range anchored to start of {result.lookbackDays.toFixed(0)}d window ({result.timeInRangePct.toFixed(1)}% time in range)
              </p>
            </div>
            <span className="font-mono-num rounded border border-slate-800 bg-slate-900 px-2 py-0.5 text-[11px] text-slate-300">
              {series.length} OHLCV bars
            </span>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={series} margin={{ top: 8, right: 8, left: 4, bottom: 0 }}>
                <defs>
                  <linearGradient id="priceFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#38bdf8" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#38bdf8" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  dataKey="dateLabel"
                  tick={{ fill: '#64748b', fontSize: 10 }}
                  tickLine={false}
                  axisLine={{ stroke: '#1e293b' }}
                  minTickGap={34}
                />
                <YAxis
                  yAxisId="price"
                  domain={[yMin, yMax]}
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  tickLine={false}
                  axisLine={false}
                  width={62}
                  tickFormatter={(v: number) => formatPrice(v)}
                />
                <YAxis yAxisId="vol" orientation="right" hide domain={[0, (max: number) => max * 4.5]} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #334155',
                    borderRadius: 8,
                    fontSize: 11,
                  }}
                  formatter={(value: unknown, name: string) => {
                    const n = Number(value);
                    if (name === 'Price') return [formatPrice(n), `${pool.baseToken.symbol} Price`];
                    if (name === 'Volume') return [formatCompactUsd(n), 'Candle Volume'];
                    return [String(value), name];
                  }}
                />
                {bandMin !== null && bandMax !== null && (
                  <ReferenceArea
                    yAxisId="price"
                    y1={bandMin}
                    y2={bandMax}
                    fill="#10b981"
                    fillOpacity={0.14}
                    ifOverflow="extendDomain"
                  />
                )}
                <Bar
                  yAxisId="vol"
                  dataKey="candleVolumeUsd"
                  name="Volume"
                  fill="#334155"
                  opacity={0.45}
                  isAnimationActive={false}
                />
                <Area
                  yAxisId="price"
                  type="monotone"
                  dataKey="price"
                  name="Price"
                  stroke="#38bdf8"
                  strokeWidth={2}
                  fill="url(#priceFill)"
                  isAnimationActive={false}
                />
                {bandMax !== null && (
                  <ReferenceLine
                    yAxisId="price"
                    y={bandMax}
                    stroke="#10b981"
                    strokeDasharray="5 4"
                    strokeWidth={1.8}
                    ifOverflow="extendDomain"
                    label={{
                      value: `Max ${formatPrice(bandMax)}`,
                      position: 'insideTopRight',
                      fill: '#34d399',
                      fontSize: 10,
                    }}
                  />
                )}
                {bandMin !== null && (
                  <ReferenceLine
                    yAxisId="price"
                    y={bandMin}
                    stroke="#f43f5e"
                    strokeDasharray="5 4"
                    strokeWidth={1.8}
                    ifOverflow="extendDomain"
                    label={{
                      value: `Min ${formatPrice(bandMin)}`,
                      position: 'insideBottomRight',
                      fill: '#fb7185',
                      fontSize: 10,
                    }}
                  />
                )}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Chart 2: LP Total Value vs HODL OR Fees vs IL */}
        <div className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
                {pnlView === 'value'
                  ? 'LP Total Value (Pos + Fees − Costs) vs HODL'
                  : 'Cumulative Fee Income vs Impermanent Loss ($)'}
              </h3>
              <p className="mt-0.5 text-[11px] text-slate-400">
                {pnlView === 'value'
                  ? 'Compares net LP equity against simply holding the exact initial token deposit'
                  : 'Tracks whether real OHLCV fee accrual outpaces concentrated IL drag'}
              </p>
            </div>
            <div className="flex rounded-md border border-slate-800 bg-slate-950 p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPnlView('value')}
                className={`rounded px-2 py-0.5 font-medium transition ${
                  pnlView === 'value'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                LP vs HODL
              </button>
              <button
                type="button"
                onClick={() => setPnlView('fees_vs_il')}
                className={`rounded px-2 py-0.5 font-medium transition ${
                  pnlView === 'fees_vs_il'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Fees vs IL
              </button>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              {pnlView === 'value' ? (
                <LineChart data={series} margin={{ top: 8, right: 8, left: 6, bottom: 0 }}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fill: '#64748b', fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: '#1e293b' }}
                    minTickGap={34}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    width={64}
                    tickFormatter={(v: number) => formatCompactUsd(v)}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(value: unknown, name: string) => [formatUsd(Number(value)), name]}
                  />
                  <Line
                    type="monotone"
                    dataKey="lpTotalValueUsd"
                    name="LP Net Value"
                    stroke="#10b981"
                    strokeWidth={2.2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="hodlValueUsd"
                    name="HODL Benchmark"
                    stroke="#94a3b8"
                    strokeWidth={1.7}
                    strokeDasharray="4 4"
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              ) : (
                <LineChart data={series} margin={{ top: 8, right: 8, left: 6, bottom: 0 }}>
                  <CartesianGrid stroke="#1e293b" strokeDasharray="3 3" vertical={false} />
                  <XAxis
                    dataKey="dateLabel"
                    tick={{ fill: '#64748b', fontSize: 10 }}
                    tickLine={false}
                    axisLine={{ stroke: '#1e293b' }}
                    minTickGap={34}
                  />
                  <YAxis
                    domain={['auto', 'auto']}
                    tick={{ fill: '#94a3b8', fontSize: 10 }}
                    tickLine={false}
                    axisLine={false}
                    width={64}
                    tickFormatter={(v: number) => formatUsd(v)}
                  />
                  <ReferenceLine y={0} stroke="#475569" strokeDasharray="3 3" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: 8,
                      fontSize: 11,
                    }}
                    formatter={(value: unknown, name: string) => [formatUsd(Number(value), true), name]}
                  />
                  <Line
                    type="monotone"
                    dataKey="cumulativeFeesUsd"
                    name="Cumulative Fees"
                    stroke="#10b981"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="ilUsd"
                    name="Impermanent Loss"
                    stroke="#f43f5e"
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="netVsHodlUsd"
                    name="Net vs HODL"
                    stroke="#38bdf8"
                    strokeWidth={1.8}
                    strokeDasharray="3 3"
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Explicit Model Assumptions & CoinGecko Attribution Footer */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-900/50 px-3.5 py-2 text-[11px] text-slate-400">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="inline-flex items-center gap-1 font-medium text-slate-300">
            <Info className="h-3.5 w-3.5 text-cyan-400" />
            Model Assumptions:
          </span>
          <span className="font-mono-num">Fee={params.feeTierPercent.toFixed(2)}%</span>
          <span className="font-mono-num">Eff={result.capitalEfficiency.toFixed(2)}×</span>
          <span className="font-mono-num">
            Peer k_pool={params.isFullRange ? '1.0×' : `${params.peerConcentrationFactor.toFixed(1)}×`}
          </span>
          <span className="font-mono-num">Slippage={params.executionSlippageBps} bps</span>
          <span className="font-mono-num">
            Solana Tx={formatUsd(params.solanaTxCostUsd)}
          </span>
        </div>
        <a
          href={`https://www.geckoterminal.com/solana/pools/${pool.address}?utm_source=rangeguard&utm_medium=referral`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-lime-300/90 hover:text-lime-200"
        >
          <span>On-chain OHLCV &amp; pool data provided by CoinGecko API / GeckoTerminal</span>
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>
    </div>
  );
}
