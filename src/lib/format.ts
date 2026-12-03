export function formatCompactUsd(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(1)}K`;
  return `${sign}$${abs.toFixed(2)}`;
}

export function formatUsd(val: number | null | undefined, signed = false): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const sign = val < 0 ? '-' : signed && val > 0 ? '+' : '';
  const abs = Math.abs(val);
  return `${sign}$${abs.toLocaleString('en-US', {
    minimumFractionDigits: abs < 10 ? 2 : 0,
    maximumFractionDigits: abs < 10 ? 2 : 2,
  })}`;
}

export function formatPrice(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val) || val <= 0) return '—';
  if (val >= 1000) return `$${val.toLocaleString('en-US', { maximumFractionDigits: 2 })}`;
  if (val >= 1) return `$${val.toFixed(4)}`;
  if (val >= 0.01) return `$${val.toFixed(5)}`;
  if (val >= 0.0001) return `$${val.toFixed(7)}`;
  return `$${val.toExponential(3)}`;
}

export function formatPct(val: number | null | undefined, signed = true): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '—';
  const sign = signed && val > 0 ? '+' : '';
  return `${sign}${val.toFixed(2)}%`;
}

export function formatTokenAmount(val: number): string {
  if (!Number.isFinite(val)) return '0';
  if (val >= 1_000_000) return new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(val);
  if (val >= 100) return val.toLocaleString('en-US', { maximumFractionDigits: 2 });
  if (val >= 1) return val.toFixed(4);
  return val.toFixed(6);
}

export function shortenAddress(addr: string | null | undefined, chars = 4): string {
  if (!addr) return '—';
  if (addr.length <= chars * 2 + 3) return addr;
  return `${addr.slice(0, chars)}…${addr.slice(-chars)}`;
}

export function getDexPoolUrl(dexId: string, poolAddress: string, baseMint: string, quoteMint: string): string {
  const lower = dexId.toLowerCase();
  if (lower.includes('orca')) {
    return `https://www.orca.so/pools?tokens=${baseMint}&tokens=${quoteMint}`;
  }
  if (lower.includes('raydium')) {
    return `https://raydium.io/clmm/create-position/?pool_id=${poolAddress}`;
  }
  if (lower.includes('meteora')) {
    return `https://app.meteora.ag/dlmm/${poolAddress}`;
  }
  return `https://www.geckoterminal.com/solana/pools/${poolAddress}`;
}

export function getSolscanUrl(address: string, type: 'account' | 'token' | 'tx' = 'account'): string {
  return `https://solscan.io/${type}/${address}`;
}
