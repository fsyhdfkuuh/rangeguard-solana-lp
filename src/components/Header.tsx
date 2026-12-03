import { Activity, KeyRound, ShieldCheck, Wallet, ExternalLink } from 'lucide-react';
import type { CoinGeckoConfig, SolanaWalletState } from '../types';
import { formatCompactUsd, shortenAddress } from '../lib/format';

interface HeaderProps {
  solanaSlot: number | null;
  cgConfig: CoinGeckoConfig;
  wallet: SolanaWalletState | null;
  onOpenWalletModal: () => void;
  onOpenApiModal: () => void;
  decisionCount: number;
  activeTab: 'planner' | 'log';
  onTabChange: (tab: 'planner' | 'log') => void;
}

export function Header({
  solanaSlot,
  cgConfig,
  wallet,
  onOpenWalletModal,
  onOpenApiModal,
  decisionCount,
  activeTab,
  onTabChange,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#070b12]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400 shadow-sm shadow-emerald-500/10">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-base font-bold tracking-tight text-white">RangeGuard</h1>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
                Solana CLMM
              </span>
            </div>
            <p className="text-xs text-slate-400">
              LP Position Planner, OHLCV Backtester &amp; On-Chain Risk Engine
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900/70 p-1">
          <button
            type="button"
            onClick={() => onTabChange('planner')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'planner'
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            LP Planner &amp; Backtester
          </button>
          <button
            type="button"
            onClick={() => onTabChange('log')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition ${
              activeTab === 'log'
                ? 'bg-emerald-500/15 text-emerald-300 ring-1 ring-emerald-500/30'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Decision Log
            <span className="font-mono-num rounded bg-slate-800 px-1.5 py-0.5 text-[10px] text-slate-300">
              {decisionCount}
            </span>
          </button>
        </div>

        {/* Status & Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Live Solana Slot */}
          <div
            className="hidden items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/60 px-2.5 py-1.5 text-xs text-slate-300 xl:flex"
            title="Live Solana Mainnet Slot via JSON-RPC"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]" />
            <Activity className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-slate-400">Slot</span>
            <span className="font-mono-num font-medium text-slate-200">
              {solanaSlot ? solanaSlot.toLocaleString() : 'Syncing…'}
            </span>
          </div>

          {/* CoinGecko Attribution Link */}
          <a
            href="https://www.coingecko.com/en/api?utm_source=rangeguard&utm_medium=referral"
            target="_blank"
            rel="noopener noreferrer"
            className="hidden items-center gap-1.5 rounded-lg border border-lime-500/25 bg-lime-500/5 px-2.5 py-1.5 text-xs font-medium text-lime-300 transition hover:border-lime-400/40 hover:bg-lime-500/10 md:flex"
          >
            <span>Powered by CoinGecko API</span>
            <ExternalLink className="h-3 w-3 opacity-75" />
          </a>

          {/* API Tier Button */}
          <button
            type="button"
            onClick={onOpenApiModal}
            className="flex items-center gap-1.5 rounded-lg border border-slate-700/80 bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:bg-slate-800"
          >
            <KeyRound className="h-3.5 w-3.5 text-amber-400" />
            <span>
              {cgConfig.apiKey
                ? cgConfig.tier === 'pro'
                  ? 'CG Analyst/Pro'
                  : 'CG Demo Key'
                : 'CG Public API'}
            </span>
          </button>

          {/* Solana Wallet Button */}
          <button
            type="button"
            onClick={onOpenWalletModal}
            className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              wallet
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20'
                : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
            }`}
          >
            <Wallet className="h-3.5 w-3.5" />
            {wallet ? (
              <span className="font-mono-num">
                {shortenAddress(wallet.address)} · {formatCompactUsd(wallet.totalKnownValueUsd)}
              </span>
            ) : (
              <span>Connect Solana Wallet</span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
