export type ApiTier = 'public' | 'demo' | 'pro';

export interface CoinGeckoConfig {
  apiKey: string;
  tier: ApiTier;
}

export interface TokenMeta {
  address: string;
  symbol: string;
  name: string;
  imageUrl?: string | null;
  coingeckoCoinId?: string | null;
  decimals?: number;
}

export interface PoolSummary {
  id: string;
  address: string;
  name: string;
  dexId: string;
  dexName: string;
  baseToken: TokenMeta;
  quoteToken: TokenMeta;
  basePriceUsd: number;
  quotePriceUsd: number;
  priceInQuote: number;
  tvlUsd: number;
  volume24hUsd: number;
  volume1hUsd: number;
  volume6hUsd: number;
  priceChange24hPct: number;
  priceChange1hPct: number;
  feePercent: number | null;
  inferredFeePercent: number;
  poolCreatedAt: string | null;
  buys24h: number;
  sells24h: number;
  uniqueTraders24h: number;
  fdvUsd: number | null;
  volToTvlRatio: number;
  riskFlags: RiskFlag[];
  riskScore: number; // 0 (safest) to 100 (highest risk)
}

export interface RiskFlag {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  detail: string;
}

export interface OhlcvCandle {
  timestamp: number; // unix seconds
  open: number;
  high: number;
  low: number;
  close: number;
  volumeUsd: number;
}

export interface PoolTrade {
  txHash: string;
  blockNumber: number;
  timestamp: string;
  wallet: string;
  kind: 'buy' | 'sell';
  fromAmount: number;
  toAmount: number;
  volumeUsd: number;
  priceUsd: number;
  isAnomalous: boolean;
}

export type TimeframeOption = '7d' | '14d' | '30d' | '90d';

export interface LpSimulationParams {
  depositUsd: number;
  entryPrice: number; // base price in quote terms (or USD if quote ~ USD)
  minPrice: number;
  maxPrice: number;
  isFullRange: boolean;
  feeTierPercent: number; // e.g., 0.04, 0.25, 0.30
  poolTvlUsd: number;
  peerConcentrationFactor: number; // average concentration multiplier of competing pool TVL (1 for V2 AMM, ~4 for CLMM)
  executionSlippageBps: number; // one-way swap/entry+exit cost in bps
  solanaTxCostUsd: number; // estimated Solana priority + rent overhead
}

export interface BacktestPoint {
  timestamp: number;
  dateLabel: string;
  price: number;
  inRange: boolean;
  inRangeFraction: number;
  candleVolumeUsd: number;
  candleFeesUsd: number;
  cumulativeFeesUsd: number;
  lpValueWithoutFeesUsd: number;
  lpTotalValueUsd: number;
  hodlValueUsd: number;
  ilUsd: number;
  ilPercent: number;
  netVsHodlUsd: number;
  netVsHodlPercent: number;
}

export interface StressTestRow {
  shockPercent: number;
  targetPrice: number;
  status: 'In Range' | '100% Base (Below Min)' | '100% Quote (Above Max)';
  lpValueUsd: number;
  hodlValueUsd: number;
  ilUsd: number;
  ilPercent: number;
  daysOfFeesToBreakEven: number | null;
}

export interface LpSimulationResult {
  initialBaseAmount: number;
  initialQuoteAmount: number;
  initialBaseSharePct: number;
  initialQuoteSharePct: number;
  liquidityL: number;
  capitalEfficiency: number;
  effectiveFeeSharePct: number;
  estimatedDailyFeesAtCurrentVolUsd: number;
  estimatedGrossFeeAprPct: number;
  // Historical replay outputs
  lookbackDays: number;
  timeInRangePct: number;
  inRangeCandles: number;
  totalCandles: number;
  totalFeesEarnedUsd: number;
  executionCostsUsd: number;
  finalLpValueExFeesUsd: number;
  finalLpTotalValueUsd: number;
  finalHodlValueUsd: number;
  finalIlUsd: number;
  finalIlPercent: number;
  netVsHodlUsd: number;
  netVsHodlPercent: number;
  netReturnOnDepositUsd: number;
  netReturnOnDepositPercent: number;
  annualizedNetAprVsHodlPct: number;
  realizedAnnualizedVolPct: number;
  maxDrawdownPct: number;
  breakEvenDailyVolToTvl: number | null;
  series: BacktestPoint[];
  stressTests: StressTestRow[];
}

export interface SolanaMintAudit {
  mintAddress: string;
  symbol: string;
  decimals: number | null;
  supplyFormatted: string | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  programOwner: string | null;
  isToken2022: boolean;
  error?: string;
}

export interface SolanaPoolChainAudit {
  slot: number | null;
  medianPriorityFeeMicroLamports: number | null;
  poolAccountExists: boolean;
  poolOwnerProgram: string | null;
  poolOwnerLabel: string;
  baseMintAudit: SolanaMintAudit;
  quoteMintAudit: SolanaMintAudit;
  rpcEndpoint: string;
  fetchedAt: number;
}

export interface WalletTokenHolding {
  mint: string;
  symbol: string;
  amount: number;
  decimals: number;
  priceUsd: number | null;
  valueUsd: number | null;
}

export interface SolanaWalletState {
  address: string;
  source: 'injected' | 'readonly';
  solBalance: number;
  solValueUsd: number | null;
  holdings: WalletTokenHolding[];
  totalKnownValueUsd: number;
  loading: boolean;
  error?: string;
}

export interface DecisionLogEntry {
  id: string;
  savedAt: string;
  poolAddress: string;
  poolName: string;
  dexName: string;
  timeframe: TimeframeOption;
  depositUsd: number;
  minPrice: number;
  maxPrice: number;
  isFullRange: boolean;
  feeTierPercent: number;
  peerConcentrationFactor: number;
  capitalEfficiency: number;
  timeInRangePct: number;
  totalFeesEarnedUsd: number;
  finalIlUsd: number;
  netVsHodlUsd: number;
  netVsHodlPercent: number;
  riskScore: number;
  note: string;
}
