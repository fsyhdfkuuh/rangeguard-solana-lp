import type {
  CoinGeckoConfig,
  OhlcvCandle,
  PoolSummary,
  PoolTrade,
  RiskFlag,
  TimeframeOption,
  TokenMeta,
} from '../types';

export const CURATED_SOLANA_TOKENS: Array<{
  symbol: string;
  name: string;
  mint: string;
  defaultPool?: string;
  tag: string;
}> = [
  {
    symbol: 'SOL',
    name: 'Wrapped SOL',
    mint: 'So11111111111111111111111111111111111111112',
    defaultPool: 'Czfq3xZZDmsdGdUyrNLtRhGc47cXcZtLG4crryfu44zE',
    tag: 'Blue Chip',
  },
  {
    symbol: 'JUP',
    name: 'Jupiter',
    mint: 'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    tag: 'DeFi',
  },
  {
    symbol: 'RAY',
    name: 'Raydium',
    mint: '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    tag: 'DEX',
  },
  {
    symbol: 'BONK',
    name: 'Bonk',
    mint: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    tag: 'Long Tail',
  },
  {
    symbol: 'JTO',
    name: 'Jito',
    mint: 'jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL',
    tag: 'LST / MEV',
  },
  {
    symbol: 'WIF',
    name: 'dogwifhat',
    mint: 'EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm',
    tag: 'Long Tail',
  },
  {
    symbol: 'PYTH',
    name: 'Pyth Network',
    mint: 'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    tag: 'Oracle',
  },
];

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();
const inFlightRequests = new Map<string, Promise<unknown>>();

export function getDefaultCoinGeckoConfig(): CoinGeckoConfig {
  const envKey = (import.meta.env.VITE_COINGECKO_API_KEY as string | undefined)?.trim() ?? '';
  const envTier = (import.meta.env.VITE_COINGECKO_API_TIER as string | undefined)?.trim() ?? 'pro';
  if (envKey) {
    return {
      apiKey: envKey,
      tier: envTier === 'demo' ? 'demo' : 'pro',
    };
  }
  return { apiKey: '', tier: 'public' };
}

function getOnchainBase(config: CoinGeckoConfig): { baseUrl: string; headers: Record<string, string> } {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (config.apiKey && config.tier === 'pro') {
    headers['x-cg-pro-api-key'] = config.apiKey;
    return { baseUrl: 'https://pro-api.coingecko.com/api/v3/onchain', headers };
  }
  if (config.apiKey && config.tier === 'demo') {
    headers['x-cg-demo-api-key'] = config.apiKey;
    return { baseUrl: 'https://api.coingecko.com/api/v3/onchain', headers };
  }
  // Zero-config public onchain API operated by CoinGecko (GeckoTerminal v2 — identical JSON:API schema)
  return { baseUrl: 'https://api.geckoterminal.com/api/v2', headers };
}

function getCoreBase(config: CoinGeckoConfig): { baseUrl: string; headers: Record<string, string> } {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (config.apiKey && config.tier === 'pro') {
    headers['x-cg-pro-api-key'] = config.apiKey;
    return { baseUrl: 'https://pro-api.coingecko.com/api/v3', headers };
  }
  if (config.apiKey && config.tier === 'demo') {
    headers['x-cg-demo-api-key'] = config.apiKey;
    return { baseUrl: 'https://api.coingecko.com/api/v3', headers };
  }
  return { baseUrl: 'https://api.coingecko.com/api/v3', headers };
}

async function cachedFetchJson<T>(
  cacheKey: string,
  url: string,
  headers: Record<string, string>,
  ttlMs: number,
  fallbackUrl?: string,
): Promise<T> {
  const now = Date.now();
  const cached = responseCache.get(cacheKey);
  if (cached && cached.expiresAt > now) {
    return cached.data as T;
  }

  const existing = inFlightRequests.get(cacheKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = (async () => {
    const attempt = async (targetUrl: string, hdrs: Record<string, string>) => {
      for (let tries = 0; tries < 2; tries++) {
        try {
          const res = await fetch(targetUrl, { headers: hdrs });
          if (res.status === 429 && tries === 0) {
            await new Promise((r) => setTimeout(r, 1500));
            continue;
          }
          if (!res.ok) {
            throw new Error(`CoinGecko API HTTP ${res.status}`);
          }
          return (await res.json()) as T;
        } catch (fetchErr) {
          if (tries === 0) {
            await new Promise((r) => setTimeout(r, 1600));
            continue;
          }
          throw fetchErr;
        }
      }
      throw new Error('CoinGecko API request failed after retry');
    };

    try {
      const data = await attempt(url, headers);
      responseCache.set(cacheKey, { data, expiresAt: Date.now() + ttlMs });
      return data;
    } catch (err) {
      if (fallbackUrl) {
        const data = await attempt(fallbackUrl, { Accept: 'application/json' });
        responseCache.set(cacheKey, { data, expiresAt: Date.now() + ttlMs });
        return data;
      }
      throw err;
    } finally {
      inFlightRequests.delete(cacheKey);
    }
  })();

  inFlightRequests.set(cacheKey, promise);
  return promise;
}

function num(v: unknown, fallback = 0): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const n = Number.parseFloat(v);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

function stripNetworkPrefix(id: string | undefined | null): string {
  if (!id) return '';
  return id.startsWith('solana_') ? id.slice('solana_'.length) : id;
}

function inferFeePercent(rawFee: number | null, poolName: string, dexId: string): number {
  if (rawFee !== null && rawFee > 0 && rawFee <= 10) return rawFee;
  const match = poolName.match(/(\d+(?:\.\d+)?)\s*%/);
  if (match) {
    const parsed = Number.parseFloat(match[1]);
    if (Number.isFinite(parsed) && parsed > 0 && parsed <= 10) return parsed;
  }
  const lowerDex = dexId.toLowerCase();
  const isMajorPair = /\b(SOL|USDC|USDT|WSOL)\b.*\b(SOL|USDC|USDT|WSOL)\b/i.test(poolName);
  if (lowerDex.includes('orca')) return isMajorPair ? 0.04 : 0.3;
  if (lowerDex.includes('raydium-clmm')) return isMajorPair ? 0.04 : 0.25;
  if (lowerDex.includes('meteora')) return isMajorPair ? 0.05 : 0.2;
  if (lowerDex.includes('raydium')) return 0.25;
  if (lowerDex.includes('pump')) return 0.25;
  return 0.25;
}

function analyzePoolRisk(pool: {
  tvlUsd: number;
  volume24hUsd: number;
  volToTvlRatio: number;
  poolCreatedAt: string | null;
  buys24h: number;
  sells24h: number;
  priceChange24hPct: number;
}): { flags: RiskFlag[]; score: number } {
  const flags: RiskFlag[] = [];
  let score = 15; // baseline DeFi LP smart-contract & IL risk

  // 1. Spoofed / anomalous TVL check (huge TVL with near-zero volume)
  if (pool.tvlUsd > 100_000_000 && pool.volToTvlRatio < 0.01) {
    flags.push({
      id: 'spoofed-tvl',
      severity: 'danger',
      title: 'Anomalous / Unverified TVL Ratio',
      detail: `Reported TVL exceeds $100M while 24h Vol/TVL is ${(pool.volToTvlRatio * 100).toFixed(3)}%. Often indicates illiquid synthetic or spoofed reserve valuations.`,
    });
    score += 45;
  }

  // 2. Thin liquidity risk
  if (pool.tvlUsd < 50_000) {
    flags.push({
      id: 'thin-tvl',
      severity: 'danger',
      title: 'Thin Pool Liquidity (<$50k)',
      detail: 'Low reserve depth creates extreme slippage on entry/exit and high whale-driven IL.',
    });
    score += 30;
  } else if (pool.tvlUsd < 250_000) {
    flags.push({
      id: 'moderate-tvl',
      severity: 'warning',
      title: 'Moderate Liquidity (<$250k)',
      detail: 'Position sizing should stay below 2–3% of pool TVL to avoid moving the market.',
    });
    score += 12;
  }

  // 3. Pool age check
  if (pool.poolCreatedAt) {
    const ageDays = (Date.now() - Date.parse(pool.poolCreatedAt)) / 86_400_000;
    if (Number.isFinite(ageDays) && ageDays < 7) {
      flags.push({
        id: 'new-pool',
        severity: 'warning',
        title: `New Pool (${Math.max(0, ageDays).toFixed(1)}d old)`,
        detail: 'Pools younger than 7 days have limited OHLCV history and higher early-LP risk.',
      });
      score += 18;
    }
  }

  // 4. Severe 24h directional move (high IL / LVR regime)
  if (Math.abs(pool.priceChange24hPct) >= 18) {
    flags.push({
      id: 'high-vol',
      severity: 'danger',
      title: `Extreme 24h Move (${pool.priceChange24hPct > 0 ? '+' : ''}${pool.priceChange24hPct.toFixed(1)}%)`,
      detail: 'High directional volatility accelerates concentrated impermanent loss and range exits.',
    });
    score += 20;
  } else if (Math.abs(pool.priceChange24hPct) >= 8) {
    flags.push({
      id: 'elevated-vol',
      severity: 'warning',
      title: `Elevated 24h Volatility (${pool.priceChange24hPct > 0 ? '+' : ''}${pool.priceChange24hPct.toFixed(1)}%)`,
      detail: 'Consider wider CLMM bounds (±15% to ±30%) to maintain time-in-range.',
    });
    score += 10;
  }

  // 5. Directional sell/buy flow skew (toxic orderflow warning)
  const totalTx = pool.buys24h + pool.sells24h;
  if (totalTx > 50) {
    const sellShare = pool.sells24h / totalTx;
    if (sellShare > 0.68) {
      flags.push({
        id: 'sell-skew',
        severity: 'warning',
        title: `Heavy Sell Flow (${(sellShare * 100).toFixed(0)}% Sells)`,
        detail: 'One-sided selling increases adverse selection (LVR) for LPs accumulating depreciating inventory.',
      });
      score += 12;
    }
  }

  // 6. Low activity
  if (pool.volume24hUsd < 10_000) {
    flags.push({
      id: 'low-volume',
      severity: 'warning',
      title: 'Low Daily Volume (<$10k)',
      detail: 'Fee income is unlikely to offset gas, slippage, and impermanent loss.',
    });
    score += 15;
  }

  if (flags.length === 0) {
    flags.push({
      id: 'healthy',
      severity: 'info',
      title: 'Healthy Liquidity & Flow Profile',
      detail: 'Deep TVL, active two-sided orderflow, and verified volume/TVL efficiency.',
    });
  }

  return { flags, score: Math.min(100, Math.max(5, Math.round(score))) };
}

interface RawJsonApiItem {
  id: string;
  type: string;
  attributes: Record<string, unknown>;
  relationships?: Record<string, { data?: { id: string; type: string } }>;
}

function parseIncludedMap(included: RawJsonApiItem[] | undefined): Map<string, RawJsonApiItem> {
  const map = new Map<string, RawJsonApiItem>();
  if (!Array.isArray(included)) return map;
  for (const item of included) {
    map.set(`${item.type}:${item.id}`, item);
  }
  return map;
}

function parsePoolItem(item: RawJsonApiItem, includedMap: Map<string, RawJsonApiItem>): PoolSummary {
  const a = item.attributes ?? {};
  const rels = item.relationships ?? {};

  const baseId = rels.base_token?.data?.id ?? '';
  const quoteId = rels.quote_token?.data?.id ?? '';
  const dexId = rels.dex?.data?.id ?? 'solana-dex';

  const baseInc = includedMap.get(`token:${baseId}`);
  const quoteInc = includedMap.get(`token:${quoteId}`);
  const dexInc = includedMap.get(`dex:${dexId}`);

  const rawName = String(a.name ?? a.pool_name ?? 'UNKNOWN / UNKNOWN');
  const nameParts = rawName.split('/').map((s) => s.trim().replace(/\s+\d+(?:\.\d+)?%$/, ''));

  const baseToken: TokenMeta = {
    address: String(baseInc?.attributes?.address ?? stripNetworkPrefix(baseId)),
    symbol: String(baseInc?.attributes?.symbol ?? nameParts[0] ?? 'BASE'),
    name: String(baseInc?.attributes?.name ?? nameParts[0] ?? 'Base Token'),
    imageUrl: (baseInc?.attributes?.image_url as string | null | undefined) ?? null,
    coingeckoCoinId: (baseInc?.attributes?.coingecko_coin_id as string | null | undefined) ?? null,
    decimals: baseInc?.attributes?.decimals ? Number(baseInc.attributes.decimals) : undefined,
  };

  const quoteToken: TokenMeta = {
    address: String(quoteInc?.attributes?.address ?? stripNetworkPrefix(quoteId)),
    symbol: String(quoteInc?.attributes?.symbol ?? nameParts[1] ?? 'QUOTE'),
    name: String(quoteInc?.attributes?.name ?? nameParts[1] ?? 'Quote Token'),
    imageUrl: (quoteInc?.attributes?.image_url as string | null | undefined) ?? null,
    coingeckoCoinId: (quoteInc?.attributes?.coingecko_coin_id as string | null | undefined) ?? null,
    decimals: quoteInc?.attributes?.decimals ? Number(quoteInc.attributes.decimals) : undefined,
  };

  const dexName = String(dexInc?.attributes?.name ?? dexId.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()));
  const basePriceUsd = num(a.base_token_price_usd);
  const quotePriceUsd = num(a.quote_token_price_usd, 1);
  const priceInQuote = num(
    a.base_token_price_quote_token,
    quotePriceUsd > 0 ? basePriceUsd / quotePriceUsd : basePriceUsd,
  );
  const tvlUsd = num(a.reserve_in_usd);
  const volObj = (a.volume_usd as Record<string, unknown> | undefined) ?? {};
  const volume24hUsd = num(volObj.h24);
  const volume6hUsd = num(volObj.h6);
  const volume1hUsd = num(volObj.h1);

  const pcObj = (a.price_change_percentage as Record<string, unknown> | undefined) ?? {};
  const priceChange24hPct = num(pcObj.h24);
  const priceChange1hPct = num(pcObj.h1);

  const txObj = (a.transactions as Record<string, Record<string, unknown>> | undefined)?.h24 ?? {};
  const buys24h = num(txObj.buys);
  const sells24h = num(txObj.sells);
  const uniqueTraders24h = num(txObj.unique_traders);

  const rawFee = a.pool_fee_percentage !== null && a.pool_fee_percentage !== undefined
    ? num(a.pool_fee_percentage, -1)
    : null;
  const feePercent = rawFee !== null && rawFee > 0 ? rawFee : null;
  const inferredFeePercent = inferFeePercent(feePercent, rawName, dexId);
  const poolCreatedAt = typeof a.pool_created_at === 'string' ? a.pool_created_at : null;
  const fdvUsd = a.fdv_usd ? num(a.fdv_usd) : null;
  const volToTvlRatio = tvlUsd > 0 ? volume24hUsd / tvlUsd : 0;

  const { flags: riskFlags, score: riskScore } = analyzePoolRisk({
    tvlUsd,
    volume24hUsd,
    volToTvlRatio,
    poolCreatedAt,
    buys24h,
    sells24h,
    priceChange24hPct,
  });

  return {
    id: item.id,
    address: String(a.address ?? stripNetworkPrefix(item.id)),
    name: rawName,
    dexId,
    dexName,
    baseToken,
    quoteToken,
    basePriceUsd,
    quotePriceUsd,
    priceInQuote,
    tvlUsd,
    volume24hUsd,
    volume1hUsd,
    volume6hUsd,
    priceChange24hPct,
    priceChange1hPct,
    feePercent,
    inferredFeePercent,
    poolCreatedAt,
    buys24h,
    sells24h,
    uniqueTraders24h,
    fdvUsd,
    volToTvlRatio,
    riskFlags,
    riskScore,
  };
}

export async function fetchTokenPools(
  tokenAddress: string,
  config: CoinGeckoConfig,
): Promise<PoolSummary[]> {
  const { baseUrl, headers } = getOnchainBase(config);
  const path = `/networks/solana/tokens/${encodeURIComponent(tokenAddress)}/pools?include=base_token,quote_token,dex&page=1`;
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;
  const json = await cachedFetchJson<{ data?: RawJsonApiItem[]; included?: RawJsonApiItem[] }>(
    `token_pools:${config.tier}:${tokenAddress}`,
    `${baseUrl}${path}`,
    headers,
    60_000,
    fallback,
  );
  const inc = parseIncludedMap(json.included);
  return (json.data ?? []).map((item) => parsePoolItem(item, inc));
}

export const CURATED_SOLANA_RWA_POOLS: Array<{
  symbol: string;
  name: string;
  poolAddress: string;
  tag: string;
}> = [
  { symbol: 'NVDAx', name: 'NVIDIA xStock', poolAddress: '49iMatQtoyabsYAQc8GafVq6aeBFVDxSRH44oiatyyw6', tag: 'Equity RWA' },
  { symbol: 'TSLAx', name: 'Tesla xStock', poolAddress: '8aDaBQkTrS6HVMjyc6EZebgdiaXhLYGriDWKWWp1NpFF', tag: 'Equity RWA' },
  { symbol: 'SPYx', name: 'S&P 500 xStock', poolAddress: '6truu3rZuiB9rKQg4VYC3Dt3QwV7DgwGqXrYUcrvnDDE', tag: 'ETF RWA' },
  { symbol: 'AAPLx', name: 'Apple xStock', poolAddress: 'CKwJZwm7oj3nu4653N1EpDrqXbXAYXoPFiPeEnLouF8y', tag: 'Equity RWA' },
  { symbol: 'USDY', name: 'Ondo US Treasury Yield', poolAddress: 'AGXrswVDRoUf62UX9voTXv6TCGw6fBUEwDpyUd9YdZfD', tag: 'Treasury RWA' },
];

export async function fetchSolanaRwaPools(config: CoinGeckoConfig): Promise<PoolSummary[]> {
  const { baseUrl, headers } = getOnchainBase(config);
  const addrs = CURATED_SOLANA_RWA_POOLS.map((p) => p.poolAddress).join(',');
  const path = `/networks/solana/pools/multi/${encodeURIComponent(addrs)}?include=base_token,quote_token,dex`;
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;
  const json = await cachedFetchJson<{ data?: RawJsonApiItem[]; included?: RawJsonApiItem[] }>(
    `rwa_pools:${config.tier}`,
    `${baseUrl}${path}`,
    headers,
    60_000,
    fallback,
  );
  const inc = parseIncludedMap(json.included);
  return (json.data ?? [])
    .map((item) => parsePoolItem(item, inc))
    .sort((a, b) => b.volume24hUsd - a.volume24hUsd);
}

export async function fetchSolanaTrendingPools(config: CoinGeckoConfig): Promise<PoolSummary[]> {
  const { baseUrl, headers } = getOnchainBase(config);
  const path = '/networks/solana/trending_pools?include=base_token,quote_token,dex&page=1';
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;
  const json = await cachedFetchJson<{ data?: RawJsonApiItem[]; included?: RawJsonApiItem[] }>(
    `trending_pools:${config.tier}`,
    `${baseUrl}${path}`,
    headers,
    60_000,
    fallback,
  );
  const inc = parseIncludedMap(json.included);
  return (json.data ?? []).map((item) => parsePoolItem(item, inc));
}

export async function searchSolanaPools(
  query: string,
  config: CoinGeckoConfig,
): Promise<PoolSummary[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const { baseUrl, headers } = getOnchainBase(config);
  const path = `/search/pools?query=${encodeURIComponent(trimmed)}&network=solana&include=base_token,quote_token,dex&page=1`;
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;
  const json = await cachedFetchJson<{ data?: RawJsonApiItem[]; included?: RawJsonApiItem[] }>(
    `search:${config.tier}:${trimmed.toLowerCase()}`,
    `${baseUrl}${path}`,
    headers,
    45_000,
    fallback,
  );
  const inc = parseIncludedMap(json.included);
  return (json.data ?? []).map((item) => parsePoolItem(item, inc));
}

export async function fetchPoolDetail(
  poolAddress: string,
  config: CoinGeckoConfig,
): Promise<PoolSummary | null> {
  const { baseUrl, headers } = getOnchainBase(config);
  const path = `/networks/solana/pools/${encodeURIComponent(poolAddress)}?include=base_token,quote_token,dex`;
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;
  const json = await cachedFetchJson<{ data?: RawJsonApiItem; included?: RawJsonApiItem[] }>(
    `pool_detail:${config.tier}:${poolAddress}`,
    `${baseUrl}${path}`,
    headers,
    45_000,
    fallback,
  );
  if (!json.data) return null;
  return parsePoolItem(json.data, parseIncludedMap(json.included));
}

export async function fetchPoolOhlcv(
  poolAddress: string,
  timeframe: TimeframeOption,
  config: CoinGeckoConfig,
): Promise<OhlcvCandle[]> {
  const tfMap: Record<TimeframeOption, { unit: 'hour' | 'day'; aggregate: number; limit: number }> = {
    '7d': { unit: 'hour', aggregate: 1, limit: 168 },
    '14d': { unit: 'hour', aggregate: 4, limit: 84 },
    '30d': { unit: 'hour', aggregate: 4, limit: 180 },
    '90d': { unit: 'day', aggregate: 1, limit: 90 },
  };
  const { unit, aggregate, limit } = tfMap[timeframe];
  const { baseUrl, headers } = getOnchainBase(config);
  const path = `/networks/solana/pools/${encodeURIComponent(poolAddress)}/ohlcv/${unit}?aggregate=${aggregate}&limit=${limit}&currency=usd&token=base`;
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;

  const json = await cachedFetchJson<{
    data?: { attributes?: { ohlcv_list?: number[][] } };
  }>(
    `ohlcv:${config.tier}:${poolAddress}:${timeframe}`,
    `${baseUrl}${path}`,
    headers,
    90_000,
    fallback,
  );

  const list = json.data?.attributes?.ohlcv_list ?? [];
  return list
    .map((row) => ({
      timestamp: Number(row[0]),
      open: Number(row[1]),
      high: Number(row[2]),
      low: Number(row[3]),
      close: Number(row[4]),
      volumeUsd: Number(row[5] ?? 0),
    }))
    .filter((c) => Number.isFinite(c.timestamp) && Number.isFinite(c.close) && c.close > 0)
    .sort((a, b) => a.timestamp - b.timestamp);
}

export async function fetchPoolTrades(
  poolAddress: string,
  config: CoinGeckoConfig,
): Promise<PoolTrade[]> {
  const { baseUrl, headers } = getOnchainBase(config);
  const path = `/networks/solana/pools/${encodeURIComponent(poolAddress)}/trades?trade_volume_in_usd_greater_than=50`;
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;
  const json = await cachedFetchJson<{ data?: RawJsonApiItem[] }>(
    `trades:${config.tier}:${poolAddress}`,
    `${baseUrl}${path}`,
    headers,
    30_000,
    fallback,
  );

  return (json.data ?? []).slice(0, 30).map((item) => {
    const a = item.attributes ?? {};
    const kind = String(a.kind) === 'sell' ? 'sell' : 'buy';
    return {
      txHash: String(a.tx_hash ?? ''),
      blockNumber: num(a.block_number),
      timestamp: String(a.block_timestamp ?? ''),
      wallet: String(a.tx_from_address ?? ''),
      kind,
      fromAmount: num(a.from_token_amount),
      toAmount: num(a.to_token_amount),
      volumeUsd: num(a.volume_in_usd),
      priceUsd: kind === 'buy' ? num(a.price_to_in_usd) : num(a.price_from_in_usd),
      isAnomalous: Boolean(a.is_anomalous),
    };
  });
}

export async function fetchSolanaTokenUsdPrices(
  mintAddresses: string[],
  config: CoinGeckoConfig,
): Promise<Record<string, number>> {
  const unique = Array.from(new Set(mintAddresses.filter(Boolean))).slice(0, 30);
  if (unique.length === 0) return {};

  const { baseUrl, headers } = getOnchainBase(config);
  const joined = unique.join(',');
  const path = `/simple/networks/solana/token_price/${encodeURIComponent(joined)}`;
  const fallback = config.apiKey ? `https://api.geckoterminal.com/api/v2${path}` : undefined;

  const prices: Record<string, number> = {};
  try {
    const json = await cachedFetchJson<{
      data?: { attributes?: { token_prices?: Record<string, string | null> } };
    }>(
      `token_prices:${config.tier}:${joined}`,
      `${baseUrl}${path}`,
      headers,
      60_000,
      fallback,
    );
    const map = json.data?.attributes?.token_prices ?? {};
    for (const [addr, val] of Object.entries(map)) {
      const parsed = num(val, -1);
      if (parsed > 0) prices[addr] = parsed;
    }
  } catch {
    // Fallback to CoinGecko core simple/price for SOL
    try {
      const core = getCoreBase(config);
      const res = await cachedFetchJson<{ solana?: { usd?: number } }>(
        `core_sol_price:${config.tier}`,
        `${core.baseUrl}/simple/price?ids=solana&vs_currencies=usd`,
        core.headers,
        60_000,
      );
      if (res.solana?.usd) {
        prices['So11111111111111111111111111111111111111112'] = res.solana.usd;
      }
    } catch {
      // ignore
    }
  }
  return prices;
}
