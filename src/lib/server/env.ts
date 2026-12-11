// Reads API keys from the server environment (.env.local). Never import from client code.

function read(name: string): string | undefined {
  const v = process.env[name]?.trim();
  return v ? v : undefined;
}

export const env = {
  get GOLD_API_KEY() {
    return read("GOLD_API_KEY");
  },
  get GOLDAPI_IO_KEY() {
    return read("GOLDAPI_IO_KEY");
  },
  get FRED_API_KEY() {
    return read("FRED_API_KEY");
  },
  get MARKET_DATA_API_KEY() {
    return read("MARKET_DATA_API_KEY");
  },
  /** Symbol requested from the market-data provider for the dollar index. */
  get MARKET_DATA_DXY_SYMBOL() {
    return read("MARKET_DATA_DXY_SYMBOL") ?? "DXY";
  },
  /** FRED gold fixing series used as a last-resort gold history source. */
  get FRED_GOLD_SERIES_ID() {
    return read("FRED_GOLD_SERIES_ID") ?? "GOLDAMGBD228NLBM";
  },
  /** Optional comma-separated RSS feed URLs that replace the default news feeds. */
  get NEWS_RSS_FEEDS() {
    return read("NEWS_RSS_FEEDS");
  },
};

export function keyStatus() {
  return {
    GOLD_API_KEY: Boolean(env.GOLD_API_KEY),
    GOLDAPI_IO_KEY: Boolean(env.GOLDAPI_IO_KEY),
    FRED_API_KEY: Boolean(env.FRED_API_KEY),
    MARKET_DATA_API_KEY: Boolean(env.MARKET_DATA_API_KEY),
  };
}
