import type { Currency, Unit } from "./constants";

export type DataStatus = "live" | "delayed" | "stale" | "demo";

/** One point of a time series. `date` is YYYY-MM-DD. */
export interface Observation {
  date: string;
  value: number;
}

/** The internal JSON envelope every /api/* route returns. */
export interface Envelope<O = Observation, M = Record<string, unknown>> {
  status: DataStatus;
  provider: string;
  seriesId?: string;
  /** When the data was produced upstream (quote time) or last fetched. ISO 8601. */
  updatedAt: string;
  observations: O[];
  notice?: string;
  meta?: M;
}

export interface FxInfo {
  /** BHD per 1 USD. */
  rate: number;
  source: "live" | "peg";
  provider: string;
  status: DataStatus;
  asOf: string;
  notice?: string;
}

export interface PriceBlock {
  price: number;
  change24h: number | null;
  high24h: number | null;
  low24h: number | null;
  prevClose: number | null;
  bid: number | null;
  ask: number | null;
}

export interface GoldQuote {
  /** Quote time, ISO 8601. */
  time: string;
  priceUsdOz: number;
  change24h: number | null;
  change24hPct: number | null;
  high24h: number | null;
  low24h: number | null;
  prevClose: number | null;
  bid: number | null;
  ask: number | null;
  marketStatus: "open" | "closed" | "unknown";
}

export interface GoldSpotMeta {
  fx: FxInfo;
  /** Same quote in every currency/unit combination, converted on the server. */
  prices: Record<Currency, Record<Unit, PriceBlock>>;
  quoteAgeSeconds: number;
  attempts: string[];
}

export interface SeriesMeta {
  label?: string;
  frequency?: string;
  missingDropped?: number;
  firstDate?: string;
  lastDate?: string;
  attempts?: string[];
  currency?: Currency;
  unit?: Unit;
  fx?: Pick<FxInfo, "provider" | "source" | "status">;
  /** Which dollar index came back: "DXY" or "DTWEXBGS" (or demo). */
  symbol?: string;
  resampled?: "daily" | "weekly" | "monthly";
}

export interface MacroSummaryItem {
  id: string;
  label: string;
  shortLabel: string;
  kind: "rate" | "index";
  status: DataStatus;
  provider: string;
  seriesId: string;
  latest: Observation | null;
  previous: Observation | null;
  /** bps for rate series, percent for index series. */
  change: number | null;
  changeUnit: "bps" | "pp" | "%";
  spark: Observation[];
  notice?: string;
}

export interface NewsItem {
  title: string;
  link: string;
  source: string;
  publishedAt: string;
  topic: string;
}

export interface StatusReport {
  keys: {
    GOLD_API_KEY: boolean;
    GOLDAPI_IO_KEY: boolean;
    FRED_API_KEY: boolean;
    MARKET_DATA_API_KEY: boolean;
  };
  ttlSeconds: Record<string, number>;
  serverTime: string;
}
