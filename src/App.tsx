import { useCallback, useEffect, useMemo, useState } from 'react';
import { ExternalLink, ShieldCheck } from 'lucide-react';
import type {
  CoinGeckoConfig,
  DecisionLogEntry,
  LpSimulationParams,
  OhlcvCandle,
  PoolSummary,
  PoolTrade,
  SolanaPoolChainAudit,
  SolanaWalletState,
  TimeframeOption,
} from './types';
import {
  CURATED_SOLANA_TOKENS,
  fetchPoolOhlcv,
  fetchPoolTrades,
  fetchSolanaRwaPools,
  fetchSolanaTrendingPools,
  fetchTokenPools,
  getDefaultCoinGeckoConfig,
  searchSolanaPools,
} from './lib/coingecko';
import { compareRangeStrategies, runHistoricalLpBacktest } from './lib/lpMath';
import { auditPoolOnSolana } from './lib/solanaRpc';
import { Header } from './components/Header';
import { PoolExplorer } from './components/PoolExplorer';
import { PositionPlanner } from './components/PositionPlanner';
import { BacktestCharts } from './components/BacktestCharts';
import { OnChainAuditPanel } from './components/OnChainAuditPanel';
import { DecisionLogPanel } from './components/DecisionLogPanel';
import { ApiConfigModal, WalletModal } from './components/Modals';

const DECISION_LOG_STORAGE_KEY = 'rangeguard_solana_lp_decisions_v1';

function loadDecisionLog(): DecisionLogEntry[] {
  try {
    const raw = localStorage.getItem(DECISION_LOG_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as DecisionLogEntry[]) : [];
  } catch {
    return [];
  }
}

function buildInitialParamsForPool(pool: PoolSummary, depositUsd = 10_000): LpSimulationParams {
  const spot = pool.basePriceUsd > 0 ? pool.basePriceUsd : 1;
  const isClmm =
    pool.dexId.includes('clmm') ||
    pool.dexId.includes('orca') ||
    pool.dexId.includes('meteora');
  return {
    depositUsd,
    entryPrice: spot,
    minPrice: Number((spot * 0.85).toPrecision(6)),
    maxPrice: Number((spot * 1.15).toPrecision(6)),
    isFullRange: false,
    feeTierPercent: pool.inferredFeePercent,
    poolTvlUsd: Math.max(1000, pool.tvlUsd),
    peerConcentrationFactor: isClmm ? 4.0 : 1.0,
    executionSlippageBps: pool.tvlUsd > 1_000_000 ? 10 : 35,
    solanaTxCostUsd: 0.05,
  };
}

export default function App() {
  const [cgConfig, setCgConfig] = useState<CoinGeckoConfig>(() => getDefaultCoinGeckoConfig());
  const [activeTab, setActiveTab] = useState<'planner' | 'log'>('planner');

  const [activeTokenMint, setActiveTokenMint] = useState<string | 'trending' | 'rwa' | 'search'>(
    CURATED_SOLANA_TOKENS[0].mint,
  );
  const [pools, setPools] = useState<PoolSummary[]>([]);
  const [selectedPool, setSelectedPool] = useState<PoolSummary | null>(null);
  const [loadingPools, setLoadingPools] = useState(true);
  const [poolsError, setPoolsError] = useState<string | null>(null);

  const [timeframe, setTimeframe] = useState<TimeframeOption>('14d');
  const [ohlcv, setOhlcv] = useState<OhlcvCandle[]>([]);
  const [loadingOhlcv, setLoadingOhlcv] = useState(false);

  const [trades, setTrades] = useState<PoolTrade[]>([]);
  const [chainAudit, setChainAudit] = useState<SolanaPoolChainAudit | null>(null);
  const [loadingAudit, setLoadingAudit] = useState(false);

  const [simParams, setSimParams] = useState<LpSimulationParams>({
    depositUsd: 10_000,
    entryPrice: 100,
    minPrice: 85,
    maxPrice: 115,
    isFullRange: false,
    feeTierPercent: 0.04,
    poolTvlUsd: 10_000_000,
    peerConcentrationFactor: 4,
    executionSlippageBps: 10,
    solanaTxCostUsd: 0.05,
  });

  const [wallet, setWallet] = useState<SolanaWalletState | null>(null);
  const [walletModalOpen, setWalletModalOpen] = useState(false);
  const [apiModalOpen, setApiModalOpen] = useState(false);
  const [decisions, setDecisions] = useState<DecisionLogEntry[]>(() => loadDecisionLog());

  const selectPoolAndInitParams = useCallback((pool: PoolSummary) => {
    setSelectedPool(pool);
    setSimParams((prev) => buildInitialParamsForPool(pool, prev.depositUsd));
  }, []);

  const loadPoolsByMint = useCallback(
    async (mint: string) => {
      setLoadingPools(true);
      setPoolsError(null);
      setActiveTokenMint(mint);
      try {
        const list = await fetchTokenPools(mint, cgConfig);
        // Sort healthy high-volume pools to the top while keeping anomalous pools visible for risk discovery
        const sorted = [...list].sort((a, b) => b.volume24hUsd - a.volume24hUsd);
        setPools(sorted);
        if (sorted.length > 0) {
          const preferred =
            sorted.find((p) => p.riskScore < 50 && p.volume24hUsd > 50_000) ?? sorted[0];
          selectPoolAndInitParams(preferred);
        }
      } catch (err) {
        setPoolsError(err instanceof Error ? err.message : 'Failed to load Solana pools');
      } finally {
        setLoadingPools(false);
      }
    },
    [cgConfig, selectPoolAndInitParams],
  );

  const loadTrendingPools = useCallback(async () => {
    setLoadingPools(true);
    setPoolsError(null);
    setActiveTokenMint('trending');
    try {
      const list = await fetchSolanaTrendingPools(cgConfig);
      setPools(list);
      if (list.length > 0) {
        selectPoolAndInitParams(list[0]);
      }
    } catch (err) {
      setPoolsError(err instanceof Error ? err.message : 'Failed to load trending pools');
    } finally {
      setLoadingPools(false);
    }
  }, [cgConfig, selectPoolAndInitParams]);

  const loadRwaPools = useCallback(async () => {
    setLoadingPools(true);
    setPoolsError(null);
    setActiveTokenMint('rwa');
    try {
      const list = await fetchSolanaRwaPools(cgConfig);
      setPools(list);
      if (list.length > 0) {
        selectPoolAndInitParams(list[0]);
      }
    } catch (err) {
      setPoolsError(err instanceof Error ? err.message : 'Failed to load Solana RWA pools');
    } finally {
      setLoadingPools(false);
    }
  }, [cgConfig, selectPoolAndInitParams]);

  const handleSearch = useCallback(
    async (query: string) => {
      setLoadingPools(true);
      setPoolsError(null);
      setActiveTokenMint('search');
      try {
        const list = await searchSolanaPools(query, cgConfig);
        const sorted = [...list].sort((a, b) => b.volume24hUsd - a.volume24hUsd);
        setPools(sorted);
        if (sorted.length > 0) {
          const preferred = sorted.find((p) => p.riskScore < 50) ?? sorted[0];
          selectPoolAndInitParams(preferred);
        }
      } catch (err) {
        setPoolsError(err instanceof Error ? err.message : 'Pool search failed');
      } finally {
        setLoadingPools(false);
      }
    },
    [cgConfig, selectPoolAndInitParams],
  );

  // Initial load: SOL pools on Solana
  useEffect(() => {
    void loadPoolsByMint(CURATED_SOLANA_TOKENS[0].mint);
  }, [loadPoolsByMint]);

  // Load OHLCV whenever selectedPool or timeframe changes
  useEffect(() => {
    if (!selectedPool) return;
    let cancelled = false;
    setLoadingOhlcv(true);
    fetchPoolOhlcv(selectedPool.address, timeframe, cgConfig)
      .then((candles) => {
        if (!cancelled) setOhlcv(candles);
      })
      .catch(() => {
        if (!cancelled) setOhlcv([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingOhlcv(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedPool, timeframe, cgConfig]);

  // Load Solana RPC audit + live swaps whenever selectedPool changes
  useEffect(() => {
    if (!selectedPool) return;
    let cancelled = false;
    setLoadingAudit(true);
    setChainAudit(null);
    setTrades([]);

    Promise.all([
      auditPoolOnSolana(
        selectedPool.address,
        selectedPool.baseToken.address,
        selectedPool.quoteToken.address,
        selectedPool.baseToken.symbol,
        selectedPool.quoteToken.symbol,
      ).catch(() => null),
      fetchPoolTrades(selectedPool.address, cgConfig).catch(() => []),
    ]).then(([audit, tradeList]) => {
      if (cancelled) return;
      setChainAudit(audit);
      setTrades(tradeList);
      setLoadingAudit(false);
    });

    return () => {
      cancelled = true;
    };
  }, [selectedPool, cgConfig]);

  const simResult = useMemo(() => {
    return runHistoricalLpBacktest(ohlcv, simParams, selectedPool?.volume24hUsd ?? 0);
  }, [ohlcv, simParams, selectedPool?.volume24hUsd]);

  const strategyComparison = useMemo(() => {
    if (!selectedPool || ohlcv.length === 0) return [];
    return compareRangeStrategies(ohlcv, simParams, selectedPool.volume24hUsd);
  }, [ohlcv, simParams, selectedPool]);

  const handleParamsChange = (patch: Partial<LpSimulationParams>) => {
    setSimParams((prev) => ({ ...prev, ...patch }));
  };

  const handleSaveDecision = (note: string) => {
    if (!selectedPool) return;
    const entry: DecisionLogEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      savedAt: new Date().toISOString(),
      poolAddress: selectedPool.address,
      poolName: selectedPool.name,
      dexName: selectedPool.dexName,
      timeframe,
      depositUsd: simParams.depositUsd,
      minPrice: simParams.minPrice,
      maxPrice: simParams.maxPrice,
      isFullRange: simParams.isFullRange,
      feeTierPercent: simParams.feeTierPercent,
      peerConcentrationFactor: simParams.peerConcentrationFactor,
      capitalEfficiency: simResult.capitalEfficiency,
      timeInRangePct: simResult.timeInRangePct,
      totalFeesEarnedUsd: simResult.totalFeesEarnedUsd,
      finalIlUsd: simResult.finalIlUsd,
      netVsHodlUsd: simResult.netVsHodlUsd,
      netVsHodlPercent: simResult.netVsHodlPercent,
      riskScore: selectedPool.riskScore,
      note,
    };
    setDecisions((prev) => {
      const next = [entry, ...prev];
      localStorage.setItem(DECISION_LOG_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleDeleteDecision = (id: string) => {
    setDecisions((prev) => {
      const next = prev.filter((e) => e.id !== id);
      localStorage.setItem(DECISION_LOG_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleClearDecisions = () => {
    setDecisions([]);
    localStorage.removeItem(DECISION_LOG_STORAGE_KEY);
  };

  const handleRefresh = () => {
    if (activeTokenMint === 'trending') {
      void loadTrendingPools();
    } else if (activeTokenMint === 'rwa') {
      void loadRwaPools();
    } else if (activeTokenMint !== 'search') {
      void loadPoolsByMint(activeTokenMint);
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Header
        solanaSlot={chainAudit?.slot ?? null}
        cgConfig={cgConfig}
        wallet={wallet}
        onOpenWalletModal={() => setWalletModalOpen(true)}
        onOpenApiModal={() => setApiModalOpen(true)}
        decisionCount={decisions.length}
        activeTab={activeTab}
        onTabChange={setActiveTab}
      />

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-5 px-4 py-5 sm:px-6">
        {activeTab === 'log' ? (
          <DecisionLogPanel
            entries={decisions}
            onDelete={handleDeleteDecision}
            onClearAll={handleClearDecisions}
          />
        ) : (
          <>
            <PoolExplorer
              pools={pools}
              selectedPool={selectedPool}
              activeTokenMint={activeTokenMint}
              loading={loadingPools}
              error={poolsError}
              onSelectToken={(mint) => void loadPoolsByMint(mint)}
              onSelectTrending={() => void loadTrendingPools()}
              onSelectRwa={() => void loadRwaPools()}
              onSearch={(q) => void handleSearch(q)}
              onSelectPool={selectPoolAndInitParams}
              onRefresh={handleRefresh}
            />

            {selectedPool && (
              <>
                <PositionPlanner
                  pool={selectedPool}
                  params={simParams}
                  result={simResult}
                  strategyComparison={strategyComparison}
                  timeframe={timeframe}
                  wallet={wallet}
                  onParamsChange={handleParamsChange}
                  onTimeframeChange={setTimeframe}
                  onSaveDecision={handleSaveDecision}
                />

                <BacktestCharts
                  pool={selectedPool}
                  params={simParams}
                  result={simResult}
                  loadingOhlcv={loadingOhlcv}
                />

                <OnChainAuditPanel
                  pool={selectedPool}
                  chainAudit={chainAudit}
                  trades={trades}
                  loadingAudit={loadingAudit}
                />
              </>
            )}
          </>
        )}
      </main>

      {/* Compliant CoinGecko Attribution & Risk Disclaimer Footer */}
      <footer className="mt-8 border-t border-slate-800/80 bg-[#070b12]/90">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 text-xs text-slate-400 sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span className="font-medium text-slate-300">RangeGuard</span>
            <span>·</span>
            <span>
              Historical simulations use real on-chain OHLCV and explicit risk assumptions; not financial advice.
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <a
              href="https://www.coingecko.com/en/api?utm_source=rangeguard&utm_medium=referral"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-medium text-lime-300 hover:text-lime-200"
            >
              Data powered by CoinGecko API
              <ExternalLink className="h-3 w-3" />
            </a>
            <a
              href="https://www.geckoterminal.com/solana/pools?utm_source=rangeguard&utm_medium=referral"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
            >
              On-chain data via GeckoTerminal
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>
        </div>
      </footer>

      <WalletModal
        open={walletModalOpen}
        wallet={wallet}
        cgConfig={cgConfig}
        onClose={() => setWalletModalOpen(false)}
        onWalletUpdate={setWallet}
      />

      <ApiConfigModal
        open={apiModalOpen}
        config={cgConfig}
        onClose={() => setApiModalOpen(false)}
        onSave={setCgConfig}
      />
    </div>
  );
}
