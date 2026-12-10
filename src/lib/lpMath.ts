import type {
  BacktestPoint,
  LpSimulationParams,
  LpSimulationResult,
  OhlcvCandle,
  StressTestRow,
} from '../types';

const FULL_RANGE_MIN_RATIO = 1e-6;
const FULL_RANGE_MAX_RATIO = 1e6;

export interface PositionComposition {
  liquidityL: number;
  baseAmount: number;
  quoteAmount: number;
  baseSharePct: number;
  quoteSharePct: number;
  capitalEfficiency: number;
}

/**
 * Exact Uniswap V3 / Raydium CLMM / Orca Whirlpool liquidity & token split
 * for a deposit of `depositUsd` (measured in quote currency units) at `entryPrice`.
 */
export function computeInitialPosition(
  depositUsd: number,
  entryPrice: number,
  minPrice: number,
  maxPrice: number,
  isFullRange: boolean,
): PositionComposition {
  if (depositUsd <= 0 || entryPrice <= 0) {
    return {
      liquidityL: 0,
      baseAmount: 0,
      quoteAmount: 0,
      baseSharePct: 50,
      quoteSharePct: 50,
      capitalEfficiency: 1,
    };
  }

  const s0 = Math.sqrt(entryPrice);

  if (isFullRange) {
    const liquidityL = depositUsd / (2 * s0);
    const baseAmount = liquidityL / s0;
    const quoteAmount = liquidityL * s0;
    return {
      liquidityL,
      baseAmount,
      quoteAmount,
      baseSharePct: 50,
      quoteSharePct: 50,
      capitalEfficiency: 1,
    };
  }

  const pA = Math.max(1e-12, Math.min(minPrice, maxPrice));
  const pB = Math.max(pA * 1.0001, Math.max(minPrice, maxPrice));
  const sA = Math.sqrt(pA);
  const sB = Math.sqrt(pB);

  let liquidityL = 0;
  let baseAmount = 0;
  let quoteAmount = 0;

  if (entryPrice <= pA) {
    // 100% base token below lower bound
    baseAmount = depositUsd / entryPrice;
    quoteAmount = 0;
    liquidityL = baseAmount / (1 / sA - 1 / sB);
  } else if (entryPrice >= pB) {
    // 100% quote token above upper bound
    baseAmount = 0;
    quoteAmount = depositUsd;
    liquidityL = quoteAmount / (sB - sA);
  } else {
    // In-range deposit: V(P0) = L * (2*sqrt(P0) - sqrt(Pa) - P0/sqrt(Pb))
    const denom = 2 * s0 - sA - entryPrice / sB;
    liquidityL = denom > 0 ? depositUsd / denom : 0;
    baseAmount = liquidityL * (1 / s0 - 1 / sB);
    quoteAmount = liquidityL * (s0 - sA);
  }

  const baseVal = baseAmount * entryPrice;
  const totalVal = Math.max(1e-12, baseVal + quoteAmount);
  const baseSharePct = (baseVal / totalVal) * 100;
  const quoteSharePct = (quoteAmount / totalVal) * 100;

  // Full-range reference liquidity for the same deposit at entryPrice: L_full = V0 / (2 * sqrt(P0))
  const lFull = depositUsd / (2 * s0);
  const capitalEfficiency = isFullRange ? 1 : lFull > 0 ? Math.max(1, liquidityL / lFull) : 1;

  return {
    liquidityL,
    baseAmount,
    quoteAmount,
    baseSharePct,
    quoteSharePct,
    capitalEfficiency,
  };
}

/**
 * Exact CLMM / V3 position value at an arbitrary target price P, excluding accrued fees.
 */
export function computePositionValueAtPrice(
  liquidityL: number,
  targetPrice: number,
  minPrice: number,
  maxPrice: number,
  isFullRange: boolean,
  _entryPrice: number,
): { baseAmount: number; quoteAmount: number; valueUsd: number; status: StressTestRow['status'] } {
  if (isFullRange) {
    const sT = Math.sqrt(Math.max(1e-12, targetPrice));
    const baseAmount = liquidityL / sT;
    const quoteAmount = liquidityL * sT;
    return {
      baseAmount,
      quoteAmount,
      valueUsd: baseAmount * targetPrice + quoteAmount,
      status: 'In Range',
    };
  }

  const pA = Math.max(1e-12, Math.min(minPrice, maxPrice));
  const pB = Math.max(pA * 1.0001, Math.max(minPrice, maxPrice));
  const sA = Math.sqrt(pA);
  const sB = Math.sqrt(pB);

  if (targetPrice <= pA) {
    const baseAmount = liquidityL * (1 / sA - 1 / sB);
    return {
      baseAmount,
      quoteAmount: 0,
      valueUsd: baseAmount * targetPrice,
      status: '100% Base (Below Min)',
    };
  }
  if (targetPrice >= pB) {
    const quoteAmount = liquidityL * (sB - sA);
    return {
      baseAmount: 0,
      quoteAmount,
      valueUsd: quoteAmount,
      status: '100% Quote (Above Max)',
    };
  }
  const sT = Math.sqrt(targetPrice);
  const baseAmount = liquidityL * (1 / sT - 1 / sB);
  const quoteAmount = liquidityL * (sT - sA);
  return {
    baseAmount,
    quoteAmount,
    valueUsd: baseAmount * targetPrice + quoteAmount,
    status: 'In Range',
  };
}

/**
 * Compute fraction [0, 1] of an OHLCV candle's [low, high] span that lies inside [minPrice, maxPrice].
 */
export function candleInRangeFraction(
  low: number,
  high: number,
  close: number,
  minPrice: number,
  maxPrice: number,
  isFullRange: boolean,
): number {
  if (isFullRange) return 1;
  const lo = Math.min(low, high);
  const hi = Math.max(low, high);
  if (hi <= minPrice || lo >= maxPrice) return 0;
  if (lo >= minPrice && hi <= maxPrice) return 1;
  const span = hi - lo;
  if (span <= 1e-12) {
    return close >= minPrice && close <= maxPrice ? 1 : 0;
  }
  const overlap = Math.max(0, Math.min(hi, maxPrice) - Math.max(lo, minPrice));
  return Math.min(1, Math.max(0, overlap / span));
}

/**
 * Format compact date labels for charts.
 */
function formatCandleDate(tsSeconds: number): string {
  const d = new Date(tsSeconds * 1000);
  const month = d.toLocaleString('en-US', { month: 'short' });
  const day = d.getDate();
  const hr = String(d.getHours()).padStart(2, '0');
  return `${month} ${day} ${hr}:00`;
}

/**
 * Run a transparent, candle-by-candle historical LP backtest on real CoinGecko OHLCV data.
 *
 * Fee Share Model (explicit & conservative):
 *   User virtual liquidity: L_user = (V0 / (2 * sqrt(P0))) * M
 *   Competing pool active virtual liquidity near spot: L_pool = (TVL / (2 * sqrt(P0))) * k_pool
 *   Effective in-range fee share: s = (V0 * M) / (V0 * M + TVL * k_pool)
 *
 * Every assumption (fee tier f, capital efficiency M, peer concentration k_pool,
 * slippage bps, and Solana tx overhead) is surfaced transparently beside the output.
 */
export function runHistoricalLpBacktest(
  candlesRaw: OhlcvCandle[],
  params: LpSimulationParams,
  currentVolume24hUsd: number,
): LpSimulationResult {
  const candles = [...candlesRaw]
    .filter((c) => Number.isFinite(c.close) && c.close > 0)
    .sort((a, b) => a.timestamp - b.timestamp);

  // Use the latest close as reference if caller didn't override, or evaluate range anchored to the backtest start
  const backtestEntryPrice = candles.length > 0 ? candles[0].close : params.entryPrice;
  const priceScale =
    params.entryPrice > 0 && backtestEntryPrice > 0 ? backtestEntryPrice / params.entryPrice : 1;

  // Map user's selected % range relative to current price onto the historical entry price
  // so historical replay tests the EXACT same percentage width (e.g., -15% / +15%) cleanly!
  const effectiveMin = params.isFullRange ? backtestEntryPrice * FULL_RANGE_MIN_RATIO : params.minPrice * priceScale;
  const effectiveMax = params.isFullRange ? backtestEntryPrice * FULL_RANGE_MAX_RATIO : params.maxPrice * priceScale;

  const initAtCurrent = computeInitialPosition(
    params.depositUsd,
    params.entryPrice,
    params.minPrice,
    params.maxPrice,
    params.isFullRange,
  );

  const initAtStart = computeInitialPosition(
    params.depositUsd,
    backtestEntryPrice,
    effectiveMin,
    effectiveMax,
    params.isFullRange,
  );

  const feeRate = Math.max(0, params.feeTierPercent) / 100;
  const kPool = params.isFullRange ? 1 : Math.max(1, params.peerConcentrationFactor);
  const safeTvl = Math.max(1000, params.poolTvlUsd);

  const effectiveFeeShare =
    (params.depositUsd * initAtCurrent.capitalEfficiency) /
    (params.depositUsd * initAtCurrent.capitalEfficiency + safeTvl * kPool);

  const estimatedDailyFeesAtCurrentVolUsd = currentVolume24hUsd * feeRate * effectiveFeeShare;
  const estimatedGrossFeeAprPct =
    params.depositUsd > 0 ? ((estimatedDailyFeesAtCurrentVolUsd * 365) / params.depositUsd) * 100 : 0;

  // Round-trip entry + exit rebalance slippage on ~50% swapped portion + Solana priority/rent cost
  const executionCostsUsd =
    params.depositUsd * (Math.max(0, params.executionSlippageBps) / 10_000) +
    Math.max(0, params.solanaTxCostUsd);

  let cumulativeFeesUsd = 0;
  let inRangeFractionSum = 0;
  let peakValue = params.depositUsd;
  let maxDrawdownPct = 0;
  const logReturns: number[] = [];

  const series: BacktestPoint[] = candles.map((candle, idx) => {
    if (idx > 0 && candles[idx - 1].close > 0 && candle.close > 0) {
      logReturns.push(Math.log(candle.close / candles[idx - 1].close));
    }

    const inRangeFrac = candleInRangeFraction(
      candle.low,
      candle.high,
      candle.close,
      effectiveMin,
      effectiveMax,
      params.isFullRange,
    );
    inRangeFractionSum += inRangeFrac;

    const candleFeesUsd = Math.max(0, candle.volumeUsd) * feeRate * effectiveFeeShare * inRangeFrac;
    cumulativeFeesUsd += candleFeesUsd;

    const pos = computePositionValueAtPrice(
      initAtStart.liquidityL,
      candle.close,
      effectiveMin,
      effectiveMax,
      params.isFullRange,
      backtestEntryPrice,
    );

    const hodlValueUsd = initAtStart.baseAmount * candle.close + initAtStart.quoteAmount;
    const lpTotalValueUsd = pos.valueUsd + cumulativeFeesUsd - executionCostsUsd;
    const ilUsd = pos.valueUsd - hodlValueUsd;
    const ilPercent = hodlValueUsd > 0 ? (ilUsd / hodlValueUsd) * 100 : 0;
    const netVsHodlUsd = lpTotalValueUsd - hodlValueUsd;
    const netVsHodlPercent = hodlValueUsd > 0 ? (netVsHodlUsd / hodlValueUsd) * 100 : 0;

    if (lpTotalValueUsd > peakValue) {
      peakValue = lpTotalValueUsd;
    }
    if (peakValue > 0) {
      const dd = ((peakValue - lpTotalValueUsd) / peakValue) * 100;
      if (dd > maxDrawdownPct) maxDrawdownPct = dd;
    }

    return {
      timestamp: candle.timestamp,
      dateLabel: formatCandleDate(candle.timestamp),
      price: candle.close,
      inRange: inRangeFrac > 0,
      inRangeFraction: inRangeFrac,
      candleVolumeUsd: candle.volumeUsd,
      candleFeesUsd,
      cumulativeFeesUsd,
      lpValueWithoutFeesUsd: pos.valueUsd,
      lpTotalValueUsd,
      hodlValueUsd,
      ilUsd,
      ilPercent,
      netVsHodlUsd,
      netVsHodlPercent,
    };
  });

  const totalCandles = series.length;
  const timeInRangePct = totalCandles > 0 ? (inRangeFractionSum / totalCandles) * 100 : 0;

  let lookbackDays = 1;
  if (candles.length >= 2) {
    const spanSec = candles[candles.length - 1].timestamp - candles[0].timestamp;
    lookbackDays = Math.max(1 / 24, spanSec / 86_400);
  }

  // Realized annualized volatility from candle log returns
  let realizedAnnualizedVolPct = 0;
  if (logReturns.length >= 2) {
    const mean = logReturns.reduce((a, b) => a + b, 0) / logReturns.length;
    const variance =
      logReturns.reduce((acc, r) => acc + (r - mean) * (r - mean), 0) / (logReturns.length - 1);
    const candlesPerDay = Math.max(1 / 7, totalCandles / lookbackDays);
    realizedAnnualizedVolPct = Math.sqrt(variance * candlesPerDay * 365) * 100;
  }

  const last = series[series.length - 1];
  const finalLpValueExFeesUsd = last ? last.lpValueWithoutFeesUsd : params.depositUsd;
  const finalLpTotalValueUsd = last ? last.lpTotalValueUsd : params.depositUsd - executionCostsUsd;
  const finalHodlValueUsd = last ? last.hodlValueUsd : params.depositUsd;
  const finalIlUsd = last ? last.ilUsd : 0;
  const finalIlPercent = last ? last.ilPercent : 0;
  const netVsHodlUsd = last ? last.netVsHodlUsd : -executionCostsUsd;
  const netVsHodlPercent = last ? last.netVsHodlPercent : 0;
  const netReturnOnDepositUsd = finalLpTotalValueUsd - params.depositUsd;
  const netReturnOnDepositPercent =
    params.depositUsd > 0 ? (netReturnOnDepositUsd / params.depositUsd) * 100 : 0;
  const annualizedNetAprVsHodlPct =
    lookbackDays > 0 ? (netVsHodlPercent / lookbackDays) * 365 : 0;

  // Break-even daily Vol/TVL needed over this window to offset observed IL + execution costs
  const totalDragUsd = Math.abs(Math.min(0, finalIlUsd)) + executionCostsUsd;
  let breakEvenDailyVolToTvl: number | null = null;
  if (feeRate > 0 && effectiveFeeShare > 0 && safeTvl > 0 && timeInRangePct > 0) {
    const neededTotalVol = totalDragUsd / (feeRate * effectiveFeeShare * (timeInRangePct / 100));
    breakEvenDailyVolToTvl = neededTotalVol / lookbackDays / safeTvl;
  }

  // Stress-test table anchored to CURRENT entry price & range
  const shocks = [-50, -30, -15, -5, 0, 5, 15, 30, 50];
  const stressTests: StressTestRow[] = shocks.map((shockPercent) => {
    const targetPrice = params.entryPrice * (1 + shockPercent / 100);
    const pos = computePositionValueAtPrice(
      initAtCurrent.liquidityL,
      targetPrice,
      params.minPrice,
      params.maxPrice,
      params.isFullRange,
      params.entryPrice,
    );
    const hodlValueUsd = initAtCurrent.baseAmount * targetPrice + initAtCurrent.quoteAmount;
    const ilUsd = pos.valueUsd - hodlValueUsd;
    const ilPercent = hodlValueUsd > 0 ? (ilUsd / hodlValueUsd) * 100 : 0;
    const ilAbs = Math.abs(Math.min(0, ilUsd));
    const daysOfFeesToBreakEven =
      ilAbs <= 1e-6
        ? 0
        : estimatedDailyFeesAtCurrentVolUsd > 0
          ? ilAbs / estimatedDailyFeesAtCurrentVolUsd
          : null;

    return {
      shockPercent,
      targetPrice,
      status: pos.status,
      lpValueUsd: pos.valueUsd,
      hodlValueUsd,
      ilUsd,
      ilPercent,
      daysOfFeesToBreakEven,
    };
  });

  return {
    initialBaseAmount: initAtCurrent.baseAmount,
    initialQuoteAmount: initAtCurrent.quoteAmount,
    initialBaseSharePct: initAtCurrent.baseSharePct,
    initialQuoteSharePct: initAtCurrent.quoteSharePct,
    liquidityL: initAtCurrent.liquidityL,
    capitalEfficiency: initAtCurrent.capitalEfficiency,
    effectiveFeeSharePct: effectiveFeeShare * 100,
    estimatedDailyFeesAtCurrentVolUsd,
    estimatedGrossFeeAprPct,
    lookbackDays,
    timeInRangePct,
    inRangeCandles: Math.round(inRangeFractionSum),
    totalCandles,
    totalFeesEarnedUsd: cumulativeFeesUsd,
    executionCostsUsd,
    finalLpValueExFeesUsd,
    finalLpTotalValueUsd,
    finalHodlValueUsd,
    finalIlUsd,
    finalIlPercent,
    netVsHodlUsd,
    netVsHodlPercent,
    netReturnOnDepositUsd,
    netReturnOnDepositPercent,
    annualizedNetAprVsHodlPct,
    realizedAnnualizedVolPct,
    maxDrawdownPct,
    breakEvenDailyVolToTvl,
    series,
    stressTests,
  };
}

export interface RangeStrategyComparison {
  id: string;
  label: string;
  downPct: number;
  upPct: number;
  isFullRange: boolean;
  capitalEfficiency: number;
  timeInRangePct: number;
  totalFeesEarnedUsd: number;
  finalIlUsd: number;
  netVsHodlUsd: number;
  netVsHodlPercent: number;
  maxDrawdownPct: number;
  isBest: boolean;
}

/**
 * Simultaneously backtests 4 canonical CLMM/V2 range widths on the exact same
 * real CoinGecko OHLCV candle history so traders can see which range won vs HODL.
 */
export function compareRangeStrategies(
  candles: OhlcvCandle[],
  baseParams: LpSimulationParams,
  currentVolume24hUsd: number,
): RangeStrategyComparison[] {
  const configs: Array<{
    id: string;
    label: string;
    downPct: number;
    upPct: number;
    isFullRange: boolean;
  }> = [
    { id: 'tight', label: 'Tight ±5%', downPct: -5, upPct: 5, isFullRange: false },
    { id: 'balanced', label: 'Balanced ±15%', downPct: -15, upPct: 15, isFullRange: false },
    { id: 'wide', label: 'Wide ±35%', downPct: -35, upPct: 35, isFullRange: false },
    { id: 'full', label: 'Full Range (V2)', downPct: -99, upPct: 9900, isFullRange: true },
  ];

  const rows = configs.map((cfg) => {
    const minPrice = cfg.isFullRange
      ? baseParams.minPrice
      : Number((baseParams.entryPrice * (1 + cfg.downPct / 100)).toPrecision(6));
    const maxPrice = cfg.isFullRange
      ? baseParams.maxPrice
      : Number((baseParams.entryPrice * (1 + cfg.upPct / 100)).toPrecision(6));

    const res = runHistoricalLpBacktest(
      candles,
      {
        ...baseParams,
        minPrice,
        maxPrice,
        isFullRange: cfg.isFullRange,
      },
      currentVolume24hUsd,
    );

    return {
      ...cfg,
      capitalEfficiency: res.capitalEfficiency,
      timeInRangePct: res.timeInRangePct,
      totalFeesEarnedUsd: res.totalFeesEarnedUsd,
      finalIlUsd: res.finalIlUsd,
      netVsHodlUsd: res.netVsHodlUsd,
      netVsHodlPercent: res.netVsHodlPercent,
      maxDrawdownPct: res.maxDrawdownPct,
      isBest: false,
    };
  });

  let bestIdx = 0;
  for (let i = 1; i < rows.length; i++) {
    if (rows[i].netVsHodlUsd > rows[bestIdx].netVsHodlUsd) {
      bestIdx = i;
    }
  }
  if (rows[bestIdx]) {
    rows[bestIdx].isBest = true;
  }
  return rows;
}
