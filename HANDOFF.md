# Handoff: Gold Research Observatory

Paste this file (or its contents) into a new Claude Code session that has the `3lwaann/Gold` repo selected.

## What to do (instructions for Claude)

1. The full project is on the `main` branch of `3lwaann/Gold`. It is deployed on Vercel from `main`.
2. Run `npm install`, then `npm test`, `npm run lint` and `npm run build`. All should pass.
3. Before changing code, read `AGENTS.md`: this Next.js version differs from older ones.
4. Ask the owner before pushing to `main`.

## What the project is

A Next.js 16 (App Router, TypeScript, Tailwind 4, Recharts) dashboard for a gold investor in Bahrain. One page shows:

- Five tabs (Overview, My gold, Markets, News, About the data), kept in the URL hash (`#my-gold`) by `src/hooks/useTab.ts`. Today's date and time sit in the top bar.
- Gold price in USD or BHD, per troy ounce or per gram (1 oz = 31.1034768 g), with prices for 24K, 22K, 21K and 18K.
- "My gold": purchases saved in the browser (`gro.portfolio.v1` in localStorage). Shows the market price on the purchase date, value today, profit or loss, premium paid over gold value and break-even price. Each lot can hold `vat` (VAT included in the price paid). Profit / loss is shown before VAT, with the after-VAT figure beside it; Bahrain rates (10% from 2022, 5% 2019 to 2021) fill the "Includes X% VAT" option. Math is in `src/lib/portfolio.ts`. Demo prices are never used to value purchases.
- Gold performance table (1W to 1Y) from one daily close series.
- Macro tiles from FRED: DGS10, DFII10, DFF or FEDFUNDS, CPI YoY (computed from CPIAUCSL), and a dollar index (ICE DXY via Twelve Data, else FRED DTWEXBGS).
- "Today's gold story": rule-based summary from the numbers. No AI.
- News from Google News RSS (no key).
- Gold vs macro chart: 1M to MAX and custom dates, Base = 100 or dual axis, Pearson r on levels and on changes.
- Research notes with the disclaimer "Correlation does not imply causation; not financial or investment advice", and a Methodology section.

Every panel shows a status badge: Live, Delayed, Stale or Demo Mode. Without API keys the app runs in Demo Mode with labelled sample data. No CSV files are used.

## Key files

- `src/app/api/*`: server routes (gold spot and history, fx, macro, macro summary, news, status). All return `{ status, provider, seriesId, updatedAt, observations, notice, meta }`.
- `src/lib/server/providers/*`: API clients (API Ninjas, GoldAPI.io, Twelve Data, FRED, Frankfurter, RSS).
- `src/lib/server/services/*`: fallback chains. Gold spot: API Ninjas spot (paid), Twelve Data quote, API Ninjas free futures price, GoldAPI.io, last daily close, then demo. Gold history: API Ninjas (paid), Twelve Data XAU/USD, FRED, then demo. FX: Frankfurter, then the CBB peg 0.376 BHD/USD.
- `src/lib/server/cache.ts`: in-memory cache with TTLs, merged requests, failure cooldown and stale fallback. `respond.ts` adds a 120 requests/min per-visitor limit.
- `src/lib/analytics.ts`, `src/lib/story.ts`: math and the story generator.
- `src/components/*`: UI. `src/__tests__/*`: tests.
- `README.md`: setup and how to get keys. `.env.example`: all settings.

## Keys (in `.env.local`, never committed)

- `GOLD_API_KEY` (API Ninjas) and `FRED_API_KEY`: recommended.
- `GOLDAPI_IO_KEY`, `MARKET_DATA_API_KEY` (Twelve Data): optional.

## Known open points

- Real API calls were never tested (no keys and blocked network in the first session). Only mocked responses were tested.
- Unconfirmed: whether API Ninjas `/v1/goldspot` returns `market_status` and `low_24h`, and the exact Frankfurter v2 reply format for BHD. The code handles missing fields and falls back safely.
- FRED seems to have removed its LBMA gold series. Long gold history needs `MARKET_DATA_API_KEY` or a paid API Ninjas plan.
- `AGENTS.md` is written by Next.js itself. Keep it.

## Design system (Dec 2026 redesign)

- 60/30/10 palette: mist `#eef1ed` (page, cards), pine `#16392e` (price hero, active tab, text), gold `#d8a440` (one action, lit figures). Light and dark tokens live in `src/app/globals.css`; the theme is set before paint by a script in `layout.tsx` and saved in `gro.theme`. Chart colours: gold `#b07a12` and blue `#2f64c9` (light), `#c08e2c` and `#6b93e6` (dark), checked with the dataviz validator.
- System font stack (SF Pro on Apple devices). No web fonts, so no extra network use.
- Tabs: Today, My gold, Markets, Tools, News (About lives in the settings menu). Phones get a floating glass tab bar.
- Tools tab (`src/components/Tools.tsx`): buy/sell estimate, zakat (85 g nisab, 2.5%), price target (checked while the page is open), weight converter. Tool figures never use sample prices.
- "Hide my amounts" blurs money (`gro.private`); installable via `app/manifest.ts`.
