import { useState } from 'react';
import { ExternalLink, KeyRound, Loader2, Shield, Wallet, X } from 'lucide-react';
import type { ApiTier, CoinGeckoConfig, SolanaWalletState } from '../types';
import {
  connectInjectedSolanaWallet,
  detectInjectedSolanaWallet,
  fetchSolanaWalletPortfolio,
} from '../lib/solanaRpc';
import { formatCompactUsd, formatTokenAmount, formatUsd, getSolscanUrl, shortenAddress } from '../lib/format';

// Public Solana ecosystem address with realistic SOL balance for read-only judge demos
const SAMPLE_PUBLIC_SOLANA_ADDRESS = 'JUP6LkbZbjS1jKKwapdHNy74zcZ3tLUZoi5QNyVTaV4';

interface WalletModalProps {
  open: boolean;
  wallet: SolanaWalletState | null;
  cgConfig: CoinGeckoConfig;
  onClose: () => void;
  onWalletUpdate: (w: SolanaWalletState | null) => void;
}

export function WalletModal({
  open,
  wallet,
  cgConfig,
  onClose,
  onWalletUpdate,
}: WalletModalProps) {
  const [addressInput, setAddressInput] = useState(wallet?.address ?? '');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const hasInjected = Boolean(detectInjectedSolanaWallet());

  const loadAddress = async (addr: string, source: 'injected' | 'readonly') => {
    setLoading(true);
    setError(null);
    try {
      const state = await fetchSolanaWalletPortfolio(addr, source, cgConfig);
      onWalletUpdate(state);
      setAddressInput(state.address);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to inspect Solana wallet');
    } finally {
      setLoading(false);
    }
  };

  const handleConnectBrowser = async () => {
    setLoading(true);
    setError(null);
    try {
      const pubkey = await connectInjectedSolanaWallet();
      await loadAddress(pubkey, 'injected');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wallet connection canceled');
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0c1220] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Wallet className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">
              Solana Wallet Connect &amp; Read-Only Inspector
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          {/* Browser Extension Connect */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <span className="font-medium text-slate-200">Browser Wallet (Phantom / Solflare)</span>
              <span
                className={`text-[10px] ${hasInjected ? 'text-emerald-400' : 'text-slate-500'}`}
              >
                {hasInjected ? 'Extension detected' : 'No extension detected'}
              </span>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={handleConnectBrowser}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-500/40 bg-cyan-500/15 py-2 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25 disabled:opacity-50"
            >
              {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Wallet className="h-3.5 w-3.5" />}
              Connect Injected Solana Wallet
            </button>
          </div>

          {/* Read-only Address Inspector */}
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
            <div className="mb-1.5 flex items-center justify-between">
              <span className="font-medium text-slate-200">Read-Only Solana Address (No Signing)</span>
              <button
                type="button"
                onClick={() => {
                  setAddressInput(SAMPLE_PUBLIC_SOLANA_ADDRESS);
                  void loadAddress(SAMPLE_PUBLIC_SOLANA_ADDRESS, 'readonly');
                }}
                className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300"
              >
                Load Sample Address
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={addressInput}
                onChange={(e) => setAddressInput(e.target.value)}
                placeholder="Paste any Solana base58 public address..."
                className="font-mono-num flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-emerald-500/60 focus:outline-none"
              />
              <button
                type="button"
                disabled={loading || !addressInput.trim()}
                onClick={() => void loadAddress(addressInput, 'readonly')}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                Inspect
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-lg border border-rose-500/35 bg-rose-500/10 px-3 py-2 text-rose-200">
              {error}
            </div>
          )}

          {/* Live On-Chain Portfolio Summary */}
          {wallet && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/[0.06] p-3.5">
              <div className="mb-2 flex items-center justify-between">
                <div>
                  <div className="text-[11px] text-slate-400">
                    Live Solana Mainnet Portfolio ({wallet.source === 'injected' ? 'Connected' : 'Read-Only'})
                  </div>
                  <a
                    href={getSolscanUrl(wallet.address, 'account')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono-num inline-flex items-center gap-1 text-xs font-semibold text-emerald-300 hover:underline"
                  >
                    {shortenAddress(wallet.address, 6)}
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400">Priced via CoinGecko</div>
                  <div className="font-mono-num text-sm font-bold text-white">
                    {formatCompactUsd(wallet.totalKnownValueUsd)}
                  </div>
                </div>
              </div>

              <div className="max-h-36 space-y-1 overflow-y-auto border-t border-slate-800/80 pt-2">
                <div className="flex justify-between text-[11px]">
                  <span className="font-medium text-slate-200">SOL (Native)</span>
                  <span className="font-mono-num text-slate-300">
                    {formatTokenAmount(wallet.solBalance)} SOL ({formatUsd(wallet.solValueUsd)})
                  </span>
                </div>
                {wallet.holdings.map((h) => (
                  <div key={h.mint} className="flex justify-between text-[11px]">
                    <span className="text-slate-300">{h.symbol}</span>
                    <span className="font-mono-num text-slate-400">
                      {formatTokenAmount(h.amount)} ({formatUsd(h.valueUsd)})
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-3 flex justify-between border-t border-slate-800/80 pt-2">
                <button
                  type="button"
                  onClick={() => onWalletUpdate(null)}
                  className="text-[11px] text-rose-300 hover:text-rose-200"
                >
                  Disconnect
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-md bg-emerald-500/20 px-3 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30"
                >
                  Use in LP Sizer
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface ApiConfigModalProps {
  open: boolean;
  config: CoinGeckoConfig;
  onClose: () => void;
  onSave: (cfg: CoinGeckoConfig) => void;
}

export function ApiConfigModal({ open, config, onClose, onSave }: ApiConfigModalProps) {
  const [tier, setTier] = useState<ApiTier>(config.tier);
  const [apiKey, setApiKey] = useState(config.apiKey);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedKey = apiKey.trim();
    onSave({
      apiKey: cleanedKey,
      tier: cleanedKey ? (tier === 'public' ? 'pro' : tier) : 'public',
    });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0c1220] p-5 shadow-2xl">
        <div className="mb-4 flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-amber-400" />
            <h3 className="text-sm font-semibold text-white">CoinGecko API Settings</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4 text-xs">
          <div className="flex items-start gap-2 rounded-lg border border-emerald-500/25 bg-emerald-500/5 p-3 text-slate-300">
            <Shield className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <p className="leading-relaxed">
              RangeGuard works out of the box with zero keys via CoinGecko&apos;s public onchain API.
              Optionally enter a <strong>CoinGecko Analyst / Pro / Demo key</strong> for 500 RPM.
              Keys stay strictly in browser session memory and are never stored or transmitted elsewhere.
            </p>
          </div>

          <div>
            <label className="mb-1 block font-medium text-slate-300">API Tier</label>
            <select
              value={tier}
              onChange={(e) => setTier(e.target.value as ApiTier)}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              <option value="public">Public Onchain API (Zero-Config Free)</option>
              <option value="pro">CoinGecko Analyst / Lite / Pro (pro-api.coingecko.com)</option>
              <option value="demo">CoinGecko Demo API (api.coingecko.com)</option>
            </select>
          </div>

          {tier !== 'public' && (
            <div>
              <label className="mb-1 block font-medium text-slate-300">
                API Key (x-cg-{tier === 'pro' ? 'pro' : 'demo'}-api-key)
              </label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                placeholder="CG-xxxxxxxxxxxxxxxxxxxxxxxx"
                className="font-mono-num w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-emerald-500/60 focus:outline-none"
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg border border-emerald-500/40 bg-emerald-500/20 px-4 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/30"
            >
              Apply
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
