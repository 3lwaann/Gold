// Optional market-data provider (MARKET_DATA_API_KEY): Twelve Data time series.
//   GET https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=1day&outputsize=5000&apikey=...
// outputsize=5000 returns the latest 5000 daily bars (about 19 years for XAU/USD).
// Used for long gold history and for ICE DXY when the plan includes it.

import type { GoldQuote, Observation } from "../../types";
import { env } from "../env";
import { fetchJson, num, unixToIso, UpstreamError } from "../http";

interface TdResponse {
  status?: string;
  message?: string;
  code?: number;
  values?: { datetime: string; close: string }[];
}

export function parseTwelveData(json: TdResponse, label: string): Observation[] {
  if (!json || json.status === "error" || !Array.isArray(json.values)) {
    throw new UpstreamError(`${label}: ${json?.message ?? "unexpected response"}`);
  }
  const byDate = new Map<string, Observation>();
  for (const v of json.values) {
    const close = num(v.close);
    if (close === null || close <= 0 || typeof v.datetime !== "string") continue;
    const date = v.datetime.slice(0, 10);
    byDate.set(date, { date, value: close });
  }
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

export async function fetchTwelveDataDaily(symbol: string): Promise<Observation[]> {
  const key = env.MARKET_DATA_API_KEY;
  if (!key) throw new UpstreamError("MARKET_DATA_API_KEY is not set");
  const label = `Twelve Data ${symbol}`;
  const params = new URLSearchParams({
    symbol,
    interval: "1day",
    outputsize: "5000",
    apikey: key,
  });
  const json = await fetchJson<TdResponse>(`https://api.twelvedata.com/time_series?${params}`, {
    label,
    timeoutMs: 15_000,
  });
  const obs = parseTwelveData(json, label);
  if (obs.length < 2) throw new UpstreamError(`${label}: only ${obs.length} points returned`);
  return obs;
}

/**
 * Latest quote: GET https://api.twelvedata.com/quote?symbol=XAU/USD
 * Fields used: close (latest price), previous_close, change, percent_change, high, low,
 * timestamp or last_quote_at (Unix seconds), is_market_open.
 */
export function parseTwelveDataQuote(json: Record<string, unknown>, nowMs = Date.now()): GoldQuote {
  if (!json || json.status === "error") {
    throw new UpstreamError(`Twelve Data quote: ${typeof json?.message === "string" ? json.message : "unexpected response"}`);
  }
  const price = num(json.close);
  if (price === null || price <= 0) throw new UpstreamError("Twelve Data quote: no valid price");
  const prev = num(json.previous_close);
  let change = num(json.change);
  let pct = num(json.percent_change);
  if (change === null && prev) change = price - prev;
  if (pct === null && change !== null && prev) pct = (change / prev) * 100;
  const ts = num(json.last_quote_at) ?? num(json.timestamp);
  const open = json.is_market_open;
  return {
    time: ts ? unixToIso(ts) : new Date(nowMs).toISOString(),
    priceUsdOz: price,
    change24h: change,
    change24hPct: pct,
    high24h: num(json.high),
    low24h: num(json.low),
    prevClose: prev,
    bid: null,
    ask: null,
    marketStatus: open === true ? "open" : open === false ? "closed" : "unknown",
  };
}

export async function fetchTwelveDataQuote(symbol = "XAU/USD"): Promise<GoldQuote> {
  const key = env.MARKET_DATA_API_KEY;
  if (!key) throw new UpstreamError("MARKET_DATA_API_KEY is not set");
  const params = new URLSearchParams({ symbol, apikey: key });
  const json = await fetchJson<Record<string, unknown>>(`https://api.twelvedata.com/quote?${params}`, {
    label: `Twelve Data quote ${symbol}`,
  });
  return parseTwelveDataQuote(json);
}
