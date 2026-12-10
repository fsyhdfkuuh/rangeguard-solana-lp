# RangeGuard — Solana CLMM LP Position Planner, OHLCV Backtester & On-Chain Risk Engine

> **Built for the CoinGecko × Superteam Long Tail Hackathon (Trading & Financial Markets Track)**
> **Live Data Attribution:** On-chain pool telemetry, OHLCV history, swap orderflow, and token USD pricing are powered by the [CoinGecko API](https://www.coingecko.com/en/api?utm_source=rangeguard&utm_medium=referral) and [GeckoTerminal](https://www.geckoterminal.com/solana/pools?utm_source=rangeguard&utm_medium=referral).

**RangeGuard** helps Solana liquidity providers, traders, and treasuries answer one hard question before deploying capital into Raydium CLMM, Orca Whirlpool, or Meteora DLMM pools:

> *"If I deploy capital into a concentrated price range on Solana, will real fee income actually beat concentrated Impermanent Loss (IL), out-of-range downtime, and execution slippage—and is the pool safe on-chain?"*

---

## Key Features

1. **Cross-DEX Solana Pool Comparator — Crypto & Tokenized Stocks / RWAs**
   - Search any Solana token symbol, SPL mint address, or pool address, or browse curated Solana crypto pairs (`SOL`, `JUP`, `RAY`, `BONK`, `JTO`, `WIF`, `PYTH`), **Trending Solana Pools**, and **Solana Tokenized Equities, ETFs & Treasuries (`NVDAx`, `TSLAx`, `SPYx`, `AAPLx`, `USDY`)** via a single batch CoinGecko `/pools/multi` call.
   - Compare top pools for the same pair across **Orca Whirlpool**, **Raydium CLMM**, **Meteora DLMM**, and **Raydium AMM** side by side: TVL, 24h Volume, Vol/TVL capital efficiency, 24h Buy/Sell flow skew, fee tier, and automated Risk Score.
   - **Automated Anomaly & Rug-Risk Diagnostics**: flags spoofed/anomalous TVL ratios (e.g., >$100M TVL with <0.01× daily Vol/TVL), thin liquidity (<$50k), ultra-new pools (<7d), extreme 24h volatility, and toxic one-sided sell flow.

2. **Exact Concentrated Liquidity (CLMM / V3) Position Sizer, 4-Strategy Matrix & Real OHLCV Backtester**
   - Closed-form Uniswap V3 / Raydium CLMM / Orca Whirlpool liquidity and token-split math verified by 7 Vitest unit tests (`npm test`).
   - **Auto-Compare All 4 Range Widths (`Tight ±5%`, `Balanced ±15%`, `Wide ±35%`, `Full Range V2`)** simultaneously on the exact same real CoinGecko OHLCV history, highlighting the **Best Historical Range** vs HODL and letting traders click any row to load its chart & bounds instantly.
   - Replays real historical **CoinGecko OHLCV candles** (`7D 1H`, `14D 4H`, `30D 4H`, `90D 1D`): accrues fees **only** during the exact candle fraction inside `[Min Price, Max Price]`, compares **Net LP Total Value** against holding the exact initial token deposit (**HODL benchmark**), and deducts execution slippage + Solana tx overhead.
   - **No Fantasy APRs**: explicitly models competing pool concentration (`Peer k_pool`) alongside fee tier, slippage bps, and Solana tx cost—every assumption is visible and editable beside every result.
   - **Instant Price-Shock Stress Test Matrix** (`-50%` to `+50%`): shows exact token conversion (`100% Base`, `In Range`, `100% Quote`), dollar/percent IL, and days of current fees required to break even.

3. **Live Solana Mainnet RPC Audit & Orderflow Microstructure**
   - Direct JSON-RPC verification on Solana Mainnet (`getSlot`, `getRecentPrioritizationFees`, `getAccountInfo` `jsonParsed`):
     - Verifies the **Pool Account Owner Program** on-chain (e.g., Orca Whirlpool CLMM `whirLb…`, Raydium CLMM `CAMMCz…`, Meteora DLMM `LBUZKh…`).
     - Audits **both Base & Quote SPL token mints** live for **Mint Authority**, **Freeze Authority**, Token Program (`SPL Token` vs `Token-2022`), decimals, and total supply.
   - Displays live recent pool swaps from CoinGecko's `/trades` endpoint with buy/sell volume skew, anomalous trade count, and direct Solscan links.

4. **Solana Wallet Connect, Read-Only Inspector & Auditable Decision Log**
   - Connect an injected Solana browser wallet (**Phantom / Solflare / Backpack**) or inspect any Solana address in **Read-Only mode** (no signing required), priced live in USD via CoinGecko to size positions directly from wallet balances.
   - Save simulated LP plans with risk notes to a persistent **Decision Log** and export to **CSV** or **JSON** for treasury review.

---

## Screenshots

### 1. Cross-DEX Solana Pool Comparator & Risk Screener
![RangeGuard Pool Comparator](docs/screenshots/01-pool-comparator.png)

### 2. Position Sizer, CLMM KPIs & Instant Price-Shock Stress Test
![RangeGuard Position Sizer and Stress Test](docs/screenshots/02-position-sizer-stress-test.png)

### 3. Real CoinGecko OHLCV Range-Band Backtester & Live Solana Mainnet RPC Risk Audit
![RangeGuard Backtest Charts and Solana RPC Audit](docs/screenshots/03-backtest-and-rpc-audit.png)

### 4. Solana Tokenized Stocks / RWA Pools (`NVDAx`, `TSLAx`, `SPYx`, `USDY`) & 4-Strategy Range Matrix
![RangeGuard Tokenized Stocks RWA and 4-Strategy Matrix](docs/screenshots/04-rwa-and-strategy-matrix.png)

---

## How CoinGecko API is Used

CoinGecko API data drives every quantitative module in RangeGuard (`src/lib/coingecko.ts`):

- **Pool Discovery & Cross-DEX Comparison**:
  - `GET /networks/solana/tokens/{mint}/pools?include=base_token,quote_token,dex` — compares Raydium, Orca, and Meteora pools for the same pair.
  - `GET /networks/solana/trending_pools?include=base_token,quote_token,dex` — discovers active long-tail Solana opportunities.
  - `GET /search/pools?query={q}&network=solana&include=base_token,quote_token,dex` — searches any Solana symbol, mint, or pool address.
- **Historical OHLCV Backtesting**:
  - `GET /networks/solana/pools/{pool}/ohlcv/{hour|day}` — powers candle-by-candle Time-in-Range calculation, fee accrual, concentrated IL tracking, realized annualized volatility ($\sigma$), and Max Drawdown.
- **Live Microstructure & Anomaly Detection**:
  - `GET /networks/solana/pools/{pool}/trades` — surfaces real-time swap tape, buy/sell flow imbalance, and `is_anomalous` swap flags.
- **Wallet Valuation**:
  - `GET /simple/networks/solana/token_price/{addresses}` (with `/simple/price` fallback) — prices live Solana wallet SOL and SPL holdings in USD.
- **API Tier Support & Attribution**:
  - Works **out of the box with zero keys** via CoinGecko's public onchain API (`api.geckoterminal.com/api/v2` + `api.coingecko.com/api/v3`), with built-in TTL caching and 429 retry handling.
  - Supports **CoinGecko Analyst / Lite / Pro keys** (`pro-api.coingecko.com/api/v3/onchain`, `x-cg-pro-api-key`) and **Demo keys** (`api.coingecko.com/api/v3/onchain`, `x-cg-demo-api-key`) via `.env` or the in-app **API Settings** modal (stored strictly in browser session memory; never committed or logged).
  - Prominent CoinGecko API & GeckoTerminal attribution links appear in the header, chart panel, and footer.

---

## How Solana is Used

RangeGuard integrates directly with Solana Mainnet in `src/lib/solanaRpc.ts` and `src/components/Modals.tsx`:

1. **Live On-Chain SPL Mint & Program Audit**: Every selected pool triggers parallel Solana Mainnet JSON-RPC calls (`getAccountInfo` with `jsonParsed`, `getSlot`, and `getRecentPrioritizationFees`) to verify the pool's on-chain DEX program owner (Raydium CLMM, Orca Whirlpool, Meteora DLMM, etc.), inspect **Mint Authority** and **Freeze Authority** status on both base and quote SPL mints, detect Token-2022 mints, and show real-time Solana slot & median priority fees.
2. **Solana Wallet Connection & Read-Only Portfolio Sizing**: Supports injected Solana wallets (`Phantom`, `Solflare`, `Backpack`) as well as read-only Solana address inspection via `getBalance` (and `getTokenAccountsByOwner` when a custom RPC is configured in `.env`), letting LPs size positions directly against real on-chain SOL balances priced via CoinGecko.
3. **Execution Deep Links**: Direct links from sized positions to open the exact pool on **Raydium**, **Orca**, **Meteora**, and **Solscan** (for pools, token mints, wallet addresses, and individual swap transactions).

---

## Math Verification & Unit Tests

RangeGuard implements exact closed-form concentrated liquidity equations in `src/lib/lpMath.ts`:

- In-range liquidity: $L = \frac{V_0}{2\sqrt{P_0} - \sqrt{P_a} - P_0/\sqrt{P_b}}$
- Capital efficiency vs full-range AMM: $M = \frac{L}{V_0 / (2\sqrt{P_0})}$
- Transparent in-range fee share against competing concentrated pool TVL ($k_{\text{pool}}$): $s = \frac{V_0 \cdot M}{V_0 \cdot M + \text{TVL} \cdot k_{\text{pool}}}$
- Full-range exact analytical fallback reproducing $2\sqrt{k}/(1+k) - 1$ with zero boundary approximation error.

Run the Vitest verification suite:

```bash
npm test
```

---

## Local Setup & Running

### Prerequisites
- Node.js 18+ (tested on Node 26)
- npm

### Quick Start (Zero-Config)

```bash
git clone <your-repo-url>
cd rangeguard-solana-lp
cp .env.example .env   # optional: add a CoinGecko Analyst/Pro/Demo API key
npm install
npm test               # verify all 6 CLMM financial math unit tests pass
npm run dev            # opens http://localhost:5173
```

### Production Build

```bash
npm run build
npm run preview
```

### Environment Variables (`.env.example`)
All environment variables are optional:
- `VITE_COINGECKO_API_KEY` — Optional CoinGecko Analyst / Lite / Pro or Demo API key. Never commit real keys.
- `VITE_COINGECKO_API_TIER` — `pro` (default for Analyst/Lite/Pro keys) or `demo`.
- `VITE_SOLANA_RPC_URL` — Optional custom Solana Mainnet RPC URL (defaults to CORS-enabled `https://solana-rpc.publicnode.com`).

---

## Disclaimer

RangeGuard is an analytical simulation and risk-inspection tool built on historical on-chain data and explicit user-configurable assumptions. Historical fee income and volatility do not guarantee future LP returns. Nothing in this repository constitutes financial advice.
