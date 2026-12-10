import { describe, expect, it } from 'vitest';
import {
  candleInRangeFraction,
  compareRangeStrategies,
  computeInitialPosition,
  computePositionValueAtPrice,
  runHistoricalLpBacktest,
} from './lpMath';
import type { OhlcvCandle } from '../types';

describe('RangeGuard CLMM / V3 LP Math Engine', () => {
  it('reproduces exact initial deposit value for in-range concentrated positions', () => {
    const pos = computeInitialPosition(10_000, 100, 85, 115, false);
    const totalValue = pos.baseAmount * 100 + pos.quoteAmount;
    expect(totalValue).toBeCloseTo(10_000, 6);
    expect(pos.capitalEfficiency).toBeGreaterThan(10);
    expect(pos.baseSharePct + pos.quoteSharePct).toBeCloseTo(100, 6);
  });

  it('has zero impermanent loss when price does not move', () => {
    const pos = computeInitialPosition(5_000, 64, 54, 74, false);
    const after = computePositionValueAtPrice(pos.liquidityL, 64, 54, 74, false, 64);
    const hodl = pos.baseAmount * 64 + pos.quoteAmount;
    expect(after.valueUsd).toBeCloseTo(hodl, 6);
    expect(after.status).toBe('In Range');
  });

  it('matches the classic full-range IL identity 2*sqrt(k)/(1+k) - 1 at 2x price move', () => {
    // At k = 2 (price doubles), classic V2 IL = 2*sqrt(2)/3 - 1 ≈ -5.7190958%
    const pos = computeInitialPosition(10_000, 100, 1, 10000, true);
    const after = computePositionValueAtPrice(pos.liquidityL, 200, 1, 10000, true, 100);
    const hodl = pos.baseAmount * 200 + pos.quoteAmount;
    const ilPct = ((after.valueUsd - hodl) / hodl) * 100;
    const expectedIlPct = ((2 * Math.sqrt(2)) / 3 - 1) * 100;
    expect(ilPct).toBeCloseTo(expectedIlPct, 2);
  });

  it('converts to 100% base below minPrice and 100% quote above maxPrice', () => {
    const pos = computeInitialPosition(10_000, 100, 90, 110, false);

    const below = computePositionValueAtPrice(pos.liquidityL, 70, 90, 110, false, 100);
    expect(below.quoteAmount).toBe(0);
    expect(below.baseAmount).toBeGreaterThan(0);
    expect(below.status).toBe('100% Base (Below Min)');

    const above = computePositionValueAtPrice(pos.liquidityL, 140, 90, 110, false, 100);
    expect(above.baseAmount).toBe(0);
    expect(above.quoteAmount).toBeGreaterThan(0);
    expect(above.status).toBe('100% Quote (Above Max)');
  });

  it('earns zero fees on candles completely outside [minPrice, maxPrice]', () => {
    expect(candleInRangeFraction(50, 75, 70, 80, 120, false)).toBe(0);
    expect(candleInRangeFraction(125, 140, 130, 80, 120, false)).toBe(0);
    expect(candleInRangeFraction(90, 110, 100, 80, 120, false)).toBe(1);
    expect(candleInRangeFraction(70, 90, 85, 80, 120, false)).toBeCloseTo(0.5, 6);
  });

  it('accurately replays historical OHLCV fees vs IL and deducts execution costs', () => {
    const candles: OhlcvCandle[] = [
      { timestamp: 1_700_000_000, open: 100, high: 102, low: 98, close: 100, volumeUsd: 2_000_000 },
      { timestamp: 1_700_086_400, open: 100, high: 105, low: 99, close: 104, volumeUsd: 2_000_000 },
      // Completely out-of-range spike: must accrue 0 fees on this candle
      { timestamp: 1_700_172_800, open: 130, high: 140, low: 125, close: 135, volumeUsd: 10_000_000 },
    ];

    const res = runHistoricalLpBacktest(
      candles,
      {
        depositUsd: 10_000,
        entryPrice: 100,
        minPrice: 90,
        maxPrice: 110,
        isFullRange: false,
        feeTierPercent: 0.25,
        poolTvlUsd: 5_000_000,
        peerConcentrationFactor: 4,
        executionSlippageBps: 10,
        solanaTxCostUsd: 0.05,
      },
      2_000_000,
    );

    expect(res.series).toHaveLength(3);
    expect(res.series[2].candleFeesUsd).toBe(0);
    expect(res.series[2].inRange).toBe(false);
    expect(res.timeInRangePct).toBeCloseTo((2 / 3) * 100, 1);
    expect(res.finalIlUsd).toBeLessThan(0);
    expect(res.executionCostsUsd).toBeCloseTo(10.05, 4);
    expect(res.netVsHodlUsd).toBeCloseTo(res.finalLpTotalValueUsd - res.finalHodlValueUsd, 6);
  });

  it('compares all 4 canonical LP strategies simultaneously and flags exactly one best range', () => {
    const candles: OhlcvCandle[] = [
      { timestamp: 1_700_000_000, open: 100, high: 101, low: 99, close: 100, volumeUsd: 5_000_000 },
      { timestamp: 1_700_086_400, open: 100, high: 103, low: 98, close: 101, volumeUsd: 5_000_000 },
      { timestamp: 1_700_172_800, open: 101, high: 102, low: 99, close: 100, volumeUsd: 5_000_000 },
    ];

    const rows = compareRangeStrategies(
      candles,
      {
        depositUsd: 10_000,
        entryPrice: 100,
        minPrice: 85,
        maxPrice: 115,
        isFullRange: false,
        feeTierPercent: 0.25,
        poolTvlUsd: 2_000_000,
        peerConcentrationFactor: 4,
        executionSlippageBps: 10,
        solanaTxCostUsd: 0.05,
      },
      5_000_000,
    );

    expect(rows).toHaveLength(4);
    expect(rows.filter((r) => r.isBest)).toHaveLength(1);
    // In a tight range-bound market with heavy volume, Tight ±5% earns highest net return
    expect(rows[0].id).toBe('tight');
    expect(rows[0].isBest).toBe(true);
    expect(rows[0].capitalEfficiency).toBeGreaterThan(rows[1].capitalEfficiency);
  });
});
