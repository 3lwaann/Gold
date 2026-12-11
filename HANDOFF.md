# Handoff: Gold Research Observatory

Paste this file (or its contents) into a new Claude Code session that has the `3lwaann/Gold` repo selected. Upload `gold-research-observatory.zip` in the same message.

## What to do (instructions for Claude)

1. The GitHub repo `3lwaann/Gold` is empty. The full project is in the uploaded zip.
2. Unzip it. The files are inside a folder named `gold-research-observatory/`. Move everything from that folder to the repo root (including `.env.example` and `.gitignore`). Do not add `node_modules`, `.next` or any `.env.local`.
3. Run `npm install`, then `npm test`, `npm run lint` and `npm run build`. All should pass (34 tests).
4. Commit with the message "Add Gold Research Observatory dashboard" and push to the branch this session gives you. The owner also wants it on `main`, so ask before pushing there.
5. Do not change the code unless asked. If something fails, report it.

## What the project is

A Next.js 16 (App Router, TypeScript, Tailwind 4, Recharts) dashboard for a gold investor in Bahrain. One page shows:

- Live gold price in USD or BHD, per troy ounce or per gram (1 oz = 31.1034768 g).
- Melt value by karat (24K, 22K, 21K, 18K) and a holdings tracker saved in the browser.
- Macro tiles from FRED: DGS10, DFII10, DFF or FEDFUNDS, CPI YoY (computed from CPIAUCSL), and a dollar index (ICE DXY via Twelve Data, else FRED DTWEXBGS).
- "Today's gold story": rule-based summary from the numbers. No AI.
- News from Google News RSS (no key).
- Gold vs macro chart: 1M to MAX and custom dates, Base = 100 or dual axis, Pearson r on levels and on changes.
- Research notes with the disclaimer "Correlation does not imply causation; not financial or investment advice", and a Methodology section.

Every panel shows a status badge: Live, Delayed, Stale or Demo Mode. Without API keys the app runs in Demo Mode with labelled sample data. No CSV files are used.

## Key files

- `src/app/api/*`: server routes (gold spot and history, fx, macro, macro summary, news, status). All return `{ status, provider, seriesId, updatedAt, observations, notice, meta }`.
- `src/lib/server/providers/*`: API clients (API Ninjas, GoldAPI.io, Twelve Data, FRED, Frankfurter, RSS).
- `src/lib/server/services/*`: fallback chains. Gold spot: API Ninjas, then GoldAPI.io, then last daily close, then demo. FX: Frankfurter, then the CBB peg 0.376 BHD/USD.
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
