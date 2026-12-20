# Gold Research Observatory

A live dashboard for gold investors, students and researchers. It has tabs for **Today**, **My gold**, **Markets**, **Tools**, **News** and **About the data** (in the menu). It has light and dark mode and a "hide my amounts" switch. Together they show:

- **Today's date and time**, and the **gold price** in USD or BHD, per troy ounce or per gram, with the daily change and prices for 24K, 22K, 21K and 18K.
- **My gold**: add each purchase (date, weight, karat, price paid, VAT in that price). See what gold cost that day, what it is worth now, your profit or loss per item and in total (before and after VAT), your break-even price, and where your money went (gold, making charges, VAT). Edit or remove purchases. Saved only in your browser, with export and import of a JSON backup.
- **Gold performance** over 1 week, 1 month, 3 months, 6 months, year to date and 1 year.
- **Macro indicators** from FRED: 10-year Treasury yield, 10-year real yield, Fed funds rate, CPI inflation and a dollar index.
- **Today's gold story**: a short summary written from the numbers on the page.
- **News** headlines on gold, central banks, the Fed, the dollar and the Gulf.
- **Comparison chart**: gold against any macro series, as Base = 100 or dual axis, with Pearson correlation.
- **Research notes** and a **Methodology** section that explain every number.

Every panel shows where its data came from and a status badge: `Live`, `Delayed`, `Stale` or `Demo Mode`.

No CSV files are used. All data comes from APIs, called only from the server.

## Quick start

You need Node.js 20 or newer.

```bash
npm install
```

```bash
cp .env.example .env.local
```

Add your keys to `.env.local` (see below), then start the app:

```bash
npm run dev
```

Open http://localhost:3000. Without keys the app runs in Demo Mode with clearly labelled sample data.

## Getting API keys

| Key | What it unlocks | Where to get it | Cost |
| --- | --- | --- | --- |
| `GOLD_API_KEY` | Gold price (API Ninjas) | Sign up at [api-ninjas.com](https://api-ninjas.com), then copy the key from your profile page. | Free tier gives the gold futures price (`/v1/goldprice`). Spot (`/v1/goldspot`) and history are premium. |
| `FRED_API_KEY` | Yields, Fed funds, CPI, broad dollar index | Create a free account at [fredaccount.stlouisfed.org](https://fredaccount.stlouisfed.org), then request a key at [API Keys](https://fredaccount.stlouisfed.org/apikeys). | Free |
| `GOLDAPI_IO_KEY` (optional) | Backup spot quote | Sign up at [goldapi.io](https://www.goldapi.io) and copy the token from the dashboard. | Small free tier, so quotes are cached for 8 h by default. |
| `MARKET_DATA_API_KEY` (recommended) | Live XAU/USD spot quote, long daily gold history, and ICE DXY, via Twelve Data | Sign up at [twelvedata.com](https://twelvedata.com) and copy the key from the dashboard. | Free Basic plan. DXY may need a paid plan; the app then falls back to FRED. |

USD/BHD rates come from [Frankfurter](https://frankfurter.dev) and need no key. News comes from public Google News RSS feeds and needs no key.

Restart `npm run dev` after changing `.env.local`. Keys stay on the server. The browser only learns whether each key is set.

## Where each number comes from

| Data | First choice | Fallbacks |
| --- | --- | --- |
| Gold spot | API Ninjas `GET /v1/goldspot` (premium) | Twelve Data `GET /quote?symbol=XAU/USD` (free), API Ninjas `GET /v1/goldprice` (free, gold futures), GoldAPI.io, the latest daily close, then Demo Mode |
| Gold history | API Ninjas `GET /v1/goldpricehistorical?period=1d` | Twelve Data `XAU/USD` daily, then FRED `GOLDAMGBD228NLBM`, then Demo Mode |
| USD/BHD | Frankfurter v2 `GET /v2/rate/USD/BHD` | Frankfurter v1, then the CBB peg of 0.376, labelled `CBB Peg (0.376 BHD/USD)` |
| 10Y yield, real yield, Fed funds | FRED `DGS10`, `DFII10`, `DFF`, `FEDFUNDS` | Last good data (`Stale`), then Demo Mode |
| CPI inflation (YoY %) | FRED `CPIAUCSL`, YoY computed on the server | Same |
| Dollar index | Twelve Data `DXY` (ICE) | FRED `DTWEXBGS` (broad trade-weighted index), then Demo Mode. The panel always names the series shown. |
| News | Google News RSS searches | Set `NEWS_RSS_FEEDS` to use your own feeds |

Note: FRED removed the LBMA gold price series from its database. The app still tries it as a last resort and moves on if it is gone. For long gold history, set `MARKET_DATA_API_KEY`.

## Internal API

All routes return the same envelope:

```json
{
  "status": "live | delayed | stale | demo",
  "provider": "API Ninjas (goldspot)",
  "seriesId": "XAU/USD",
  "updatedAt": "2026-12-11T15:20:00.000Z",
  "observations": [],
  "notice": "optional explanation",
  "meta": {}
}
```

| Route | Purpose |
| --- | --- |
| `GET /api/gold/spot` | Latest quote, with every currency and unit pre-converted in `meta.prices` and the FX source in `meta.fx` |
| `GET /api/gold/history?start=&end=&freq=&currency=&unit=` | Daily, weekly or monthly gold closes |
| `GET /api/macro/{DGS10,DFII10,DFF,FEDFUNDS,CPI_YOY,DOLLAR}?start=&end=&freq=` | One macro series |
| `GET /api/macro/summary` | Latest value, change and sparkline for every indicator |
| `GET /api/fx` and `GET /api/fx?start=&end=` | Latest USD/BHD, or its history |
| `GET /api/news` | Merged headlines |
| `GET /api/status` | Which keys are set (true or false only) and the cache TTLs |

Dates use `YYYY-MM-DD`. `freq` is `daily`, `weekly` or `monthly`. `currency` is `USD` or `BHD`. `unit` is `troy_ounce` or `gram`.

## Caching and rate limits

Upstream calls are cached in server memory and shared by all visitors:

| Data | Cache time |
| --- | --- |
| Gold spot (API Ninjas) | 60 s |
| Gold spot (GoldAPI.io backup) | 8 h (set `GOLDAPI_IO_TTL_SECONDS`) |
| Gold history, FX, FRED daily series, dollar index | 1 h |
| FRED monthly series (CPI, FEDFUNDS) | 12 h |
| News | 15 min |

Requests that arrive together share one upstream call. After an upstream failure the server waits 5 minutes (or the provider's `Retry-After`) before trying again and serves the last good data, marked `Stale`, for up to 7 days. Each visitor can make 120 API requests per minute. Responses also carry `s-maxage` headers so a CDN can cache them.

## Methods in short

- 1 troy ounce = 31.1034768 g. BHD price = USD price × USD/BHD rate.
- FRED marks missing points with `"."`. They are dropped and counted, never turned into 0.
- Yield changes in basis points: `(latest − previous) × 100`.
- CPI YoY: `((CPI[t] − CPI[t−12]) / CPI[t−12]) × 100`, fetched from 13 months before the window start.
- Pearson r is computed on dates both series share. Monthly series are paired with the same month's closing gold price. The app shows r on levels and on period changes; changes are the better guide.

Correlation does not imply causation; not financial or investment advice.

## Scripts

```bash
npm run dev        # start the dev server
```

```bash
npm test           # unit tests (parsers, math, caching, provider fallbacks)
```

```bash
npm run lint
```

```bash
npm run build
```

## Project layout

```
src/app/api/*            Route handlers (server only)
src/lib/server/providers Upstream API clients and parsers
src/lib/server/services  Provider chains, fallbacks and envelopes
src/lib/server/cache.ts  TTL cache with request merging and stale fallback
src/lib/analytics.ts     Correlation, alignment, resampling, YoY
src/lib/story.ts         Rule-based "Today's gold story"
src/components/*         Dashboard UI
```
