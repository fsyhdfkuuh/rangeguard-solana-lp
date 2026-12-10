import { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Flame,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import type { PoolSummary } from '../types';
import { CURATED_SOLANA_TOKENS } from '../lib/coingecko';
import { formatCompactUsd, formatPct, formatPrice } from '../lib/format';

interface PoolExplorerProps {
  pools: PoolSummary[];
  selectedPool: PoolSummary | null;
  activeTokenMint: string | 'trending' | 'rwa' | 'search';
  loading: boolean;
  error: string | null;
  onSelectToken: (mint: string) => void;
  onSelectTrending: () => void;
  onSelectRwa: () => void;
  onSearch: (query: string) => void;
  onSelectPool: (pool: PoolSummary) => void;
  onRefresh: () => void;
}

export function PoolExplorer({
  pools,
  selectedPool,
  activeTokenMint,
  loading,
  error,
  onSelectToken,
  onSelectTrending,
  onSelectRwa,
  onSearch,
  onSelectPool,
  onRefresh,
}: PoolExplorerProps) {
  const [query, setQuery] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query.trim());
    }
  };

  return (
    <section className="rounded-xl border border-slate-800/90 bg-[#0c1220]/90 shadow-lg">
      {/* Header + Search + Quick Tokens */}
      <div className="flex flex-col gap-3 border-b border-slate-800/80 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-white">
              Solana DEX Pool Comparator
            </h2>
            <span className="rounded bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
              Raydium · Orca · Meteora · Crypto &amp; Tokenized Stocks
            </span>
          </div>

          <form onSubmit={handleSubmit} className="flex w-full items-center gap-2 sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search SOL, JUP, BONK, mint or pool..."
                className="w-full rounded-lg border border-slate-700/80 bg-slate-950/90 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-300 transition hover:bg-emerald-500/25"
            >
              Search
            </button>
            <button
              type="button"
              onClick={onRefresh}
              title="Refresh live CoinGecko pool data"
              className="rounded-lg border border-slate-700/80 bg-slate-900 p-1.5 text-slate-400 transition hover:text-slate-100"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-emerald-400' : ''}`} />
            </button>
          </form>
        </div>

        {/* Token Quick Chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={onSelectTrending}
            className={`flex items-center gap-1 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              activeTokenMint === 'trending'
                ? 'border-amber-500/50 bg-amber-500/15 text-amber-200'
                : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:border-slate-700 hover:text-slate-200'
            }`}
          >
            <Flame className="h-3 w-3 text-amber-400" />
            Trending Solana
          </button>

          <button
            type="button"
            onClick={onSelectRwa}
            className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
              activeTokenMint === 'rwa'
                ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                : 'border-cyan-500/25 bg-cyan-500/5 text-cyan-300 hover:border-cyan-500/45 hover:bg-cyan-500/10'
            }`}
          >
            <Building2 className="h-3 w-3 text-cyan-400" />
            <span>RWA &amp; Stocks</span>
            <span className="text-[10px] text-cyan-400/80">NVDAx · SPYx</span>
          </button>

          {CURATED_SOLANA_TOKENS.map((tok) => {
            const active = activeTokenMint === tok.mint;
            return (
              <button
                key={tok.mint}
                type="button"
                onClick={() => onSelectToken(tok.mint)}
                className={`flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition ${
                  active
                    ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700 hover:text-white'
                }`}
              >
                <span>{tok.symbol}</span>
                <span className="text-[10px] text-slate-500">{tok.tag}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Error State */}
      {error && (
        <div className="m-4 flex items-center gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-200">
          <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Pool Comparison Table */}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[820px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800/80 bg-slate-950/40 text-[11px] uppercase tracking-wider text-slate-400">
              <th className="px-4 py-2.5 font-medium">Pool / Venue</th>
              <th className="px-3 py-2.5 text-right font-medium">Base Price</th>
              <th className="px-3 py-2.5 text-right font-medium">24h %</th>
              <th className="px-3 py-2.5 text-right font-medium">TVL</th>
              <th className="px-3 py-2.5 text-right font-medium">24h Volume</th>
              <th className="px-3 py-2.5 text-right font-medium">Vol / TVL</th>
              <th className="px-3 py-2.5 text-right font-medium">Est. Fee</th>
              <th className="px-3 py-2.5 text-center font-medium">24h Buy / Sell</th>
              <th className="px-4 py-2.5 text-right font-medium">Risk Check</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/60">
            {loading && pools.length === 0 ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i} className="animate-pulse">
                  <td colSpan={9} className="px-4 py-3">
                    <div className="h-4 rounded bg-slate-800/70" />
                  </td>
                </tr>
              ))
            ) : pools.length === 0 ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-slate-400">
                  No Solana pools found for this query. Try searching a symbol like SOL, JUP, or BONK.
                </td>
              </tr>
            ) : (
              pools.slice(0, 8).map((pool) => {
                const isSelected = selectedPool?.address === pool.address;
                const totalTx = pool.buys24h + pool.sells24h;
                const buyPct = totalTx > 0 ? (pool.buys24h / totalTx) * 100 : 50;
                const hasDanger = pool.riskFlags.some((f) => f.severity === 'danger');
                const hasWarn = pool.riskFlags.some((f) => f.severity === 'warning');

                return (
                  <tr
                    key={pool.address}
                    onClick={() => onSelectPool(pool)}
                    className={`cursor-pointer transition ${
                      isSelected
                        ? 'bg-emerald-500/10 hover:bg-emerald-500/15'
                        : 'hover:bg-slate-800/40'
                    }`}
                  >
                    <td className="px-4 py-2.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isSelected ? 'bg-emerald-400' : 'bg-slate-700'
                          }`}
                        />
                        <div>
                          <div className="whitespace-nowrap font-semibold text-slate-100">{pool.name}</div>
                          <div className="mt-0.5 flex items-center gap-1.5 whitespace-nowrap text-[11px] text-slate-400">
                            <span className="rounded bg-slate-800/90 px-1.5 py-0.5 text-[10px] text-slate-300">
                              {pool.dexName}
                            </span>
                            <span className="font-mono-num text-slate-500">
                              {pool.address.slice(0, 4)}…{pool.address.slice(-4)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-200">
                      {formatPrice(pool.basePriceUsd)}
                    </td>
                    <td
                      className={`font-mono-num px-3 py-2.5 text-right font-medium ${
                        pool.priceChange24hPct >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatPct(pool.priceChange24hPct)}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-200">
                      {formatCompactUsd(pool.tvlUsd)}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-200">
                      {formatCompactUsd(pool.volume24hUsd)}
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right font-medium text-cyan-300">
                      {pool.volToTvlRatio.toFixed(2)}×
                    </td>
                    <td className="font-mono-num px-3 py-2.5 text-right text-slate-300">
                      {pool.inferredFeePercent.toFixed(2)}%
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="mx-auto w-24">
                        <div className="flex justify-between text-[10px] text-slate-400">
                          <span className="text-emerald-400">{buyPct.toFixed(0)}%</span>
                          <span className="text-rose-400">{(100 - buyPct).toFixed(0)}%</span>
                        </div>
                        <div className="mt-0.5 flex h-1.5 overflow-hidden rounded-full bg-rose-500/40">
                          <div
                            className="bg-emerald-400"
                            style={{ width: `${Math.min(100, Math.max(0, buyPct))}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      {hasDanger ? (
                        <span
                          title={pool.riskFlags.map((f) => f.title).join(' | ')}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-[11px] font-medium text-rose-300"
                        >
                          <ShieldAlert className="h-3 w-3 shrink-0" />
                          Risk {pool.riskScore}
                        </span>
                      ) : hasWarn ? (
                        <span
                          title={pool.riskFlags.map((f) => f.title).join(' | ')}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-300"
                        >
                          <AlertTriangle className="h-3 w-3 shrink-0" />
                          Med {pool.riskScore}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
                          <ShieldCheck className="h-3 w-3 shrink-0" />
                          Low {pool.riskScore}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
