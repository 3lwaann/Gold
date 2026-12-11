// Shared constants used on both server and client.

/** Exact definition: 1 troy ounce = 31.1034768 grams. */
export const GRAMS_PER_TROY_OUNCE = 31.1034768;

/** Central Bank of Bahrain official peg, in BHD per 1 USD. */
export const BHD_PER_USD_PEG = 0.376;

/** A live USD/BHD reading outside this band is treated as a parse error. */
export const BHD_SANITY_BAND: [number, number] = [0.37, 0.382];

export type Currency = "USD" | "BHD";
export type Unit = "troy_ounce" | "gram";

/** Cache TTLs (seconds). Documented in the Methodology panel. */
export const TTL = {
  goldSpot: 60,
  goldApiIo: Number(process.env.GOLDAPI_IO_TTL_SECONDS) || 8 * 60 * 60,
  /** Twelve Data free plan allows 800 calls a day; 5 min keeps the quote near 300 a day. */
  twelveDataQuote: 5 * 60,
  goldHistory: 60 * 60,
  fx: 60 * 60,
  fredDaily: 60 * 60,
  fredMonthly: 12 * 60 * 60,
  dollar: 60 * 60,
  news: 15 * 60,
  /** After an upstream failure, wait this long before retrying it. */
  failureCooldown: 5 * 60,
  /** Serve last good data for at most this long once an upstream is down. */
  maxStale: 7 * 24 * 60 * 60,
} as const;

/** Quotes older than this (seconds) are labelled Delayed rather than Live. */
export const LIVE_QUOTE_MAX_AGE = 5 * 60;

export type MacroSeriesId =
  | "DGS10"
  | "DFII10"
  | "DFF"
  | "FEDFUNDS"
  | "CPI_YOY"
  | "DOLLAR";

export interface MacroSeriesDef {
  id: MacroSeriesId;
  label: string;
  shortLabel: string;
  /** FRED series fetched upstream. DOLLAR resolves at runtime (DXY or DTWEXBGS). */
  fredId: string;
  frequency: "daily" | "monthly";
  /** "rate" values are in percent and change in basis points; "index" values change in percent. */
  kind: "rate" | "index";
  unitLabel: string;
  description: string;
}

export const MACRO_SERIES: Record<MacroSeriesId, MacroSeriesDef> = {
  DGS10: {
    id: "DGS10",
    label: "U.S. 10-Year Treasury Yield",
    shortLabel: "10Y Yield",
    fredId: "DGS10",
    frequency: "daily",
    kind: "rate",
    unitLabel: "%",
    description: "Market yield on U.S. Treasuries at 10-year constant maturity.",
  },
  DFII10: {
    id: "DFII10",
    label: "U.S. 10-Year Real Yield (TIPS)",
    shortLabel: "10Y Real Yield",
    fredId: "DFII10",
    frequency: "daily",
    kind: "rate",
    unitLabel: "%",
    description: "Yield on 10-year inflation-indexed Treasuries. Often used as gold's opportunity cost.",
  },
  DFF: {
    id: "DFF",
    label: "Federal Funds Effective Rate (daily)",
    shortLabel: "Fed Funds",
    fredId: "DFF",
    frequency: "daily",
    kind: "rate",
    unitLabel: "%",
    description: "Overnight rate banks charge each other. Set by Fed policy.",
  },
  FEDFUNDS: {
    id: "FEDFUNDS",
    label: "Federal Funds Effective Rate (monthly)",
    shortLabel: "Fed Funds (M)",
    fredId: "FEDFUNDS",
    frequency: "monthly",
    kind: "rate",
    unitLabel: "%",
    description: "Monthly average of the daily effective federal funds rate.",
  },
  CPI_YOY: {
    id: "CPI_YOY",
    label: "U.S. CPI Inflation (YoY %)",
    shortLabel: "CPI YoY",
    fredId: "CPIAUCSL",
    frequency: "monthly",
    kind: "rate",
    unitLabel: "%",
    description: "Year-over-year change in CPIAUCSL, computed on the server from the monthly index.",
  },
  DOLLAR: {
    id: "DOLLAR",
    label: "U.S. Dollar Index",
    shortLabel: "Dollar",
    fredId: "DTWEXBGS",
    frequency: "daily",
    kind: "index",
    unitLabel: "index",
    description:
      "ICE DXY when a market-data key is set, otherwise the Fed's broad trade-weighted dollar index (DTWEXBGS). They are different indexes.",
  },
};

export const MACRO_SERIES_IDS = Object.keys(MACRO_SERIES) as MacroSeriesId[];

export function isMacroSeriesId(v: string): v is MacroSeriesId {
  return (MACRO_SERIES_IDS as string[]).includes(v);
}

export const KARATS = [24, 22, 21, 18] as const;
