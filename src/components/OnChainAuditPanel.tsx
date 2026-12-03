import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ExternalLink,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { PoolSummary, PoolTrade, SolanaMintAudit, SolanaPoolChainAudit } from '../types';
import { formatPrice, formatUsd, getSolscanUrl, shortenAddress } from '../lib/format';

interface OnChainAuditPanelProps {
  pool: PoolSummary;
  chainAudit: SolanaPoolChainAudit | null;
  trades: PoolTrade[];
  loadingAudit: boolean;
}

function MintAuditCard({ audit, label }: { audit: SolanaMintAudit; label: string }) {
  const mintRevoked = audit.mintAuthority === null && !audit.error;
  const freezeRevoked = audit.freezeAuthority === null && !audit.error;

  return (
    <div className="rounded-lg border border-slate-800/90 bg-slate-950/60 p-3 text-xs">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <span className="text-[10px] uppercase tracking-wider text-slate-500">{label}</span>
          <div className="flex items-center gap-1.5 font-semibold text-slate-100">
            <span>{audit.symbol}</span>
            {audit.isToken2022 && (
              <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-1 py-0.2 text-[10px] text-cyan-300">
                Token-2022
              </span>
            )}
          </div>
        </div>
        <a
          href={getSolscanUrl(audit.mintAddress, 'token')}
          target="_blank"
          rel="noopener noreferrer"
          className="font-mono-num inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-emerald-300"
        >
          {shortenAddress(audit.mintAddress, 4)}
          <ExternalLink className="h-3 w-3" />
        </a>
      </div>

      {audit.error ? (
        <div className="text-[11px] text-amber-300">{audit.error}</div>
      ) : (
        <div className="grid grid-cols-2 gap-1.5 text-[11px]">
          <div className="flex items-center justify-between rounded bg-slate-900/90 px-2 py-1">
            <span className="text-slate-400">Mint Auth</span>
            {mintRevoked ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> Revoked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-rose-400">
                <ShieldAlert className="h-3 w-3" /> Active
              </span>
            )}
          </div>
          <div className="flex items-center justify-between rounded bg-slate-900/90 px-2 py-1">
            <span className="text-slate-400">Freeze Auth</span>
            {freezeRevoked ? (
              <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                <CheckCircle2 className="h-3 w-3" /> Revoked
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 font-medium text-amber-300">
                <AlertTriangle className="h-3 w-3" /> Active
              </span>
            )}
          </div>
          <div className="flex items-center justify-between rounded bg-slate-900/90 px-2 py-1">
            <span className="text-slate-400">Decimals</span>
            <span className="font-mono-num text-slate-200">{audit.decimals ?? '—'}</span>
          </div>
          <div className="flex items-center justify-between rounded bg-slate-900/90 px-2 py-1">
            <span className="text-slate-400">Supply</span>
            <span className="font-mono-num text-slate-200">{audit.supplyFormatted ?? '—'}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function OnChainAuditPanel({
  pool,
  chainAudit,
  trades,
  loadingAudit,
}: OnChainAuditPanelProps) {
  const buyVol = trades.filter((t) => t.kind === 'buy').reduce((s, t) => s + t.volumeUsd, 0);
  const sellVol = trades.filter((t) => t.kind === 'sell').reduce((s, t) => s + t.volumeUsd, 0);
  const totalTapeVol = buyVol + sellVol;
  const buyVolPct = totalTapeVol > 0 ? (buyVol / totalTapeVol) * 100 : 50;
  const anomalousCount = trades.filter((t) => t.isAnomalous).length;

  return (
    <section className="grid grid-cols-1 gap-4 xl:grid-cols-12">
      {/* Left: Solana Mainnet RPC Audit + Pool Risk Flags (6 cols) */}
      <div className="space-y-4 rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-4 xl:col-span-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-semibold text-white">
              Live Solana Mainnet RPC Risk Audit
            </h3>
          </div>
          {chainAudit?.poolAccountExists ? (
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              {chainAudit.poolOwnerLabel}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400">
              {loadingAudit ? 'Verifying on-chain via Solana RPC…' : 'RPC verification pending'}
            </span>
          )}
        </div>

        {/* Mint Audits */}
        {chainAudit ? (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <MintAuditCard audit={chainAudit.baseMintAudit} label="Base SPL Mint" />
            <MintAuditCard audit={chainAudit.quoteMintAudit} label="Quote SPL Mint" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="h-24 animate-pulse rounded-lg bg-slate-900/70" />
            <div className="h-24 animate-pulse rounded-lg bg-slate-900/70" />
          </div>
        )}

        {/* Solana Network Telemetry */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800/80 bg-slate-950/60 px-3 py-2 text-[11px] text-slate-400">
          <span>
            Solana Slot:{' '}
            <strong className="font-mono-num text-slate-200">
              {chainAudit?.slot ? chainAudit.slot.toLocaleString() : '—'}
            </strong>
          </span>
          <span>
            Median Priority Fee:{' '}
            <strong className="font-mono-num text-slate-200">
              {chainAudit?.medianPriorityFeeMicroLamports !== null &&
              chainAudit?.medianPriorityFeeMicroLamports !== undefined
                ? `${chainAudit.medianPriorityFeeMicroLamports.toLocaleString()} µLamports`
                : '—'}
            </strong>
          </span>
          <span className="font-mono-num text-slate-500">RPC: publicnode</span>
        </div>

        {/* Automated Risk Flags */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Automated Pool Risk Diagnostics (Score {pool.riskScore}/100)
          </div>
          {pool.riskFlags.map((flag) => (
            <div
              key={flag.id}
              className={`rounded-lg border px-3 py-2 text-xs ${
                flag.severity === 'danger'
                  ? 'border-rose-500/35 bg-rose-500/10 text-rose-200'
                  : flag.severity === 'warning'
                    ? 'border-amber-500/35 bg-amber-500/10 text-amber-200'
                    : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              <div className="font-semibold">{flag.title}</div>
              <div className="mt-0.5 text-[11px] opacity-85">{flag.detail}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Right: Live Swaps & Orderflow Microstructure (6 cols) */}
      <div className="flex flex-col rounded-xl border border-slate-800/90 bg-[#0c1220]/90 p-4 xl:col-span-6">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Activity className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-white">
              Live Pool Swaps &amp; Orderflow Microstructure
            </h3>
          </div>
          <div className="flex items-center gap-2 text-[11px]">
            <span
              className={`rounded-full border px-2 py-0.5 font-medium ${
                anomalousCount > 0
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                  : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
              }`}
            >
              {anomalousCount} Anomalous Swaps
            </span>
          </div>
        </div>

        {/* Buy / Sell Volume Skew */}
        <div className="mb-3 rounded-lg border border-slate-800/80 bg-slate-950/60 p-2.5 text-[11px]">
          <div className="mb-1 flex justify-between">
            <span className="font-medium text-emerald-400">
              Recent Buy Flow: {formatUsd(buyVol)} ({buyVolPct.toFixed(0)}%)
            </span>
            <span className="font-medium text-rose-400">
              Sell Flow: {formatUsd(sellVol)} ({(100 - buyVolPct).toFixed(0)}%)
            </span>
          </div>
          <div className="flex h-1.5 overflow-hidden rounded-full bg-rose-500/50">
            <div className="bg-emerald-400" style={{ width: `${buyVolPct}%` }} />
          </div>
        </div>

        {/* Recent Swaps Table */}
        <div className="max-h-[290px] flex-1 overflow-y-auto">
          <table className="w-full border-collapse text-left text-xs">
            <thead className="sticky top-0 bg-[#0c1220] text-[10px] uppercase tracking-wider text-slate-400">
              <tr className="border-b border-slate-800">
                <th className="py-1.5 pr-2 font-medium">Side</th>
                <th className="px-2 py-1.5 text-right font-medium">Size (USD)</th>
                <th className="px-2 py-1.5 text-right font-medium">Exec Price</th>
                <th className="px-2 py-1.5 font-medium">Trader</th>
                <th className="py-1.5 pl-2 text-right font-medium">Tx</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {trades.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-slate-500">
                    Loading live pool swaps from CoinGecko Onchain API…
                  </td>
                </tr>
              ) : (
                trades.slice(0, 14).map((t) => (
                  <tr key={t.txHash} className="hover:bg-slate-800/30">
                    <td className="py-1.5 pr-2">
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                          t.kind === 'buy'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {t.kind}
                      </span>
                      {t.isAnomalous && (
                        <span className="ml-1 rounded bg-amber-500/20 px-1 py-0.5 text-[9px] text-amber-300">
                          ANOMALY
                        </span>
                      )}
                    </td>
                    <td className="font-mono-num px-2 py-1.5 text-right text-slate-200">
                      {formatUsd(t.volumeUsd)}
                    </td>
                    <td className="font-mono-num px-2 py-1.5 text-right text-slate-400">
                      {formatPrice(t.priceUsd)}
                    </td>
                    <td className="font-mono-num px-2 py-1.5 text-slate-400">
                      {shortenAddress(t.wallet, 4)}
                    </td>
                    <td className="py-1.5 pl-2 text-right">
                      <a
                        href={getSolscanUrl(t.txHash, 'tx')}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-0.5 text-[11px] text-cyan-400 hover:text-cyan-200"
                      >
                        Solscan
                        <ExternalLink className="h-2.5 w-2.5" />
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
