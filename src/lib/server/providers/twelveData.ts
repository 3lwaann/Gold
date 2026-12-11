// Optional market-data provider (MARKET_DATA_API_KEY): Twelve Data time series.
//   GET https://api.twelvedata.com/time_series?symbol=XAU/USD&interval=1day&outputsize=5000&apikey=...
// outputsize=5000 returns the latest 5000 daily bars (about 19 years for XAU/USD).
// Used for long gold history and for ICE DXY when the plan includes it.

import type { Observation } from "../../types";
import { env } from "../env";
import { fetchJson, num, UpstreamError } from "../http";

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
