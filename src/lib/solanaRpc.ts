import type {
  CoinGeckoConfig,
  SolanaMintAudit,
  SolanaPoolChainAudit,
  SolanaWalletState,
  WalletTokenHolding,
} from '../types';
import { fetchSolanaTokenUsdPrices } from './coingecko';

const DEFAULT_SOLANA_RPC =
  (import.meta.env.VITE_SOLANA_RPC_URL as string | undefined)?.trim() ||
  'https://solana-rpc.publicnode.com';

const TOKEN_PROGRAM_ID = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
const TOKEN_2022_PROGRAM_ID = 'TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb';
const WRAPPED_SOL_MINT = 'So11111111111111111111111111111111111111112';

const KNOWN_DEX_PROGRAMS: Record<string, string> = {
  CAMMCzo5YL8w4VFF8KVHrK22GGUsp5VTaW7grrKgrWqK: 'Raydium CLMM Program',
  '675kPX9MHTjS2zt1qfr1NYHuzeLXfQM9H24wFSUt1Mp8': 'Raydium AMM V4 Program',
  CPMMoo8L3F4NbTegBCKVNunggL7H1ZpdTHKxQB5qKP1C: 'Raydium CPMM Program',
  whirLbMiicVdio4qvUfM5KAg6Ct8VwpYzGff3uctyCc: 'Orca Whirlpool CLMM',
  LBUZKhRxPF3XUpBCjp4YzTKgLccjZhTSDM9YuVaPwxo: 'Meteora DLMM Program',
  Eo7WjKq67rjJQSZxS6z3YkapzY3eMj6Xy8X5EQVn5UaB: 'Meteora Dynamic Pools',
  pAMMBay6oceH9fJKBRHGP5D4bD4sWpmSwMn52FMfXEA: 'PumpSwap AMM',
};

const KNOWN_MINT_SYMBOLS: Record<string, string> = {
  So11111111111111111111111111111111111111112: 'wSOL',
  EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v: 'USDC',
  Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB: 'USDT',
  JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN: 'JUP',
  '4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R': 'RAY',
  DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263: 'BONK',
  jtojtomepa8beP8AuQc6eXt5FriJwfFMwQx2v2f9mCL: 'JTO',
  EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm: 'WIF',
  HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3: 'PYTH',
  mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So: 'mSOL',
  J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn: 'JitoSOL',
};

interface RpcResponse<T> {
  result?: T;
  error?: { code: number; message: string };
}

async function rpcCall<T>(method: string, params: unknown[]): Promise<T> {
  const res = await fetch(DEFAULT_SOLANA_RPC, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  if (!res.ok) {
    throw new Error(`Solana RPC HTTP ${res.status}`);
  }
  const json = (await res.json()) as RpcResponse<T>;
  if (json.error) {
    throw new Error(json.error.message || 'Solana RPC error');
  }
  return json.result as T;
}

interface ParsedAccountValue {
  owner?: string;
  data?:
    | {
        program?: string;
        parsed?: {
          type?: string;
          info?: {
            decimals?: number;
            supply?: string;
            mintAuthority?: string | null;
            freezeAuthority?: string | null;
          };
        };
      }
    | [string, string];
}

async function auditSingleMint(mintAddress: string, symbol: string): Promise<SolanaMintAudit> {
  if (!mintAddress) {
    return {
      mintAddress,
      symbol,
      decimals: null,
      supplyFormatted: null,
      mintAuthority: null,
      freezeAuthority: null,
      programOwner: null,
      isToken2022: false,
      error: 'Missing mint address',
    };
  }
  try {
    const res = await rpcCall<{ value: ParsedAccountValue | null }>('getAccountInfo', [
      mintAddress,
      { encoding: 'jsonParsed' },
    ]);
    const val = res?.value;
    if (!val) {
      return {
        mintAddress,
        symbol,
        decimals: null,
        supplyFormatted: null,
        mintAuthority: null,
        freezeAuthority: null,
        programOwner: null,
        isToken2022: false,
        error: 'Mint account not found on Solana mainnet',
      };
    }

    const owner = val.owner ?? null;
    const isToken2022 = owner === TOKEN_2022_PROGRAM_ID;
    const parsedInfo =
      val.data && !Array.isArray(val.data) ? val.data.parsed?.info : undefined;
    const decimals = parsedInfo?.decimals ?? null;
    let supplyFormatted: string | null = null;
    if (parsedInfo?.supply && decimals !== null) {
      const rawSupply = Number(parsedInfo.supply) / Math.pow(10, decimals);
      if (Number.isFinite(rawSupply)) {
        supplyFormatted =
          rawSupply === 0 && mintAddress === WRAPPED_SOL_MINT
            ? 'Native SOL (Wrapped)'
            : new Intl.NumberFormat('en-US', {
                notation: 'compact',
                maximumFractionDigits: 2,
              }).format(rawSupply);
      }
    }

    return {
      mintAddress,
      symbol,
      decimals,
      supplyFormatted,
      mintAuthority: parsedInfo?.mintAuthority ?? null,
      freezeAuthority: parsedInfo?.freezeAuthority ?? null,
      programOwner: owner,
      isToken2022,
    };
  } catch (err) {
    return {
      mintAddress,
      symbol,
      decimals: null,
      supplyFormatted: null,
      mintAuthority: null,
      freezeAuthority: null,
      programOwner: null,
      isToken2022: false,
      error: err instanceof Error ? err.message : 'RPC error',
    };
  }
}

export async function auditPoolOnSolana(
  poolAddress: string,
  baseMint: string,
  quoteMint: string,
  baseSymbol: string,
  quoteSymbol: string,
): Promise<SolanaPoolChainAudit> {
  const [slotRes, prioRes, poolAccRes, baseMintAudit, quoteMintAudit] = await Promise.all([
    rpcCall<number>('getSlot', []).catch(() => null),
    rpcCall<Array<{ prioritizationFee: number }>>('getRecentPrioritizationFees', [[]]).catch(() => null),
    rpcCall<{ value: { owner?: string } | null }>('getAccountInfo', [
      poolAddress,
      { encoding: 'base64', dataSlice: { offset: 0, length: 0 } },
    ]).catch(() => null),
    auditSingleMint(baseMint, baseSymbol),
    auditSingleMint(quoteMint, quoteSymbol),
  ]);

  let medianPrio: number | null = null;
  if (Array.isArray(prioRes) && prioRes.length > 0) {
    const sorted = prioRes.map((p) => p.prioritizationFee).sort((a, b) => a - b);
    medianPrio = sorted[Math.floor(sorted.length / 2)];
  }

  const poolOwnerProgram = poolAccRes?.value?.owner ?? null;
  const poolOwnerLabel = poolOwnerProgram
    ? KNOWN_DEX_PROGRAMS[poolOwnerProgram] ?? `Verified Program (${poolOwnerProgram.slice(0, 6)}…)`
    : 'Not Verified via RPC';

  return {
    slot: slotRes,
    medianPriorityFeeMicroLamports: medianPrio,
    poolAccountExists: Boolean(poolAccRes?.value),
    poolOwnerProgram,
    poolOwnerLabel,
    baseMintAudit,
    quoteMintAudit,
    rpcEndpoint: DEFAULT_SOLANA_RPC,
    fetchedAt: Date.now(),
  };
}

interface InjectedSolanaProvider {
  isPhantom?: boolean;
  isSolflare?: boolean;
  publicKey?: { toString(): string };
  connect: () => Promise<{ publicKey?: { toString(): string } }>;
}

export function detectInjectedSolanaWallet(): InjectedSolanaProvider | null {
  const w = window as unknown as {
    phantom?: { solana?: InjectedSolanaProvider };
    solflare?: InjectedSolanaProvider;
    solana?: InjectedSolanaProvider;
  };
  return w.phantom?.solana ?? w.solana ?? w.solflare ?? null;
}

export async function connectInjectedSolanaWallet(): Promise<string> {
  const provider = detectInjectedSolanaWallet();
  if (!provider) {
    throw new Error(
      'No browser Solana wallet extension detected (Phantom / Solflare / Backpack). Use Read-Only Address mode instead.',
    );
  }
  const resp = await provider.connect();
  const pk = resp?.publicKey?.toString() ?? provider.publicKey?.toString();
  if (!pk) throw new Error('Wallet connected without returning a public key.');
  return pk;
}

export function isValidSolanaAddress(addr: string): boolean {
  return /^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(addr.trim());
}

export async function fetchSolanaWalletPortfolio(
  walletAddress: string,
  source: 'injected' | 'readonly',
  config: CoinGeckoConfig,
): Promise<SolanaWalletState> {
  const cleanAddr = walletAddress.trim();
  if (!isValidSolanaAddress(cleanAddr)) {
    throw new Error('Invalid Solana base58 wallet address.');
  }

  const supportsOwnerScan = !DEFAULT_SOLANA_RPC.includes('publicnode.com');

  const [balRes, splRes] = await Promise.all([
    rpcCall<{ value: number }>('getBalance', [cleanAddr]),
    supportsOwnerScan
      ? rpcCall<{
          value: Array<{
            account: {
              data: {
                parsed?: {
                  info?: {
                    mint: string;
                    tokenAmount?: { uiAmount?: number | null; decimals?: number };
                  };
                };
              };
            };
          }>;
        }>('getTokenAccountsByOwner', [
          cleanAddr,
          { programId: TOKEN_PROGRAM_ID },
          { encoding: 'jsonParsed' },
        ]).catch(() => ({ value: [] }))
      : Promise.resolve({ value: [] }),
  ]);

  const solBalance = (balRes?.value ?? 0) / 1e9;
  const rawHoldings: Array<{ mint: string; amount: number; decimals: number }> = [];
  for (const item of splRes?.value ?? []) {
    const info = item.account?.data?.parsed?.info;
    const amt = info?.tokenAmount?.uiAmount ?? 0;
    if (info?.mint && amt > 0) {
      rawHoldings.push({
        mint: info.mint,
        amount: amt,
        decimals: info.tokenAmount?.decimals ?? 6,
      });
    }
  }

  const mintsToPrice = [WRAPPED_SOL_MINT, ...rawHoldings.map((h) => h.mint)];
  const prices = await fetchSolanaTokenUsdPrices(mintsToPrice, config);
  const solPrice = prices[WRAPPED_SOL_MINT] ?? null;
  const solValueUsd = solPrice !== null ? solBalance * solPrice : null;

  const holdings: WalletTokenHolding[] = rawHoldings
    .map((h) => {
      const priceUsd = prices[h.mint] ?? null;
      const valueUsd = priceUsd !== null ? h.amount * priceUsd : null;
      return {
        mint: h.mint,
        symbol: KNOWN_MINT_SYMBOLS[h.mint] ?? `${h.mint.slice(0, 4)}…${h.mint.slice(-4)}`,
        amount: h.amount,
        decimals: h.decimals,
        priceUsd,
        valueUsd,
      };
    })
    .sort((a, b) => (b.valueUsd ?? 0) - (a.valueUsd ?? 0))
    .slice(0, 12);

  const totalKnownValueUsd =
    (solValueUsd ?? 0) + holdings.reduce((sum, h) => sum + (h.valueUsd ?? 0), 0);

  return {
    address: cleanAddr,
    source,
    solBalance,
    solValueUsd,
    holdings,
    totalKnownValueUsd,
    loading: false,
  };
}
