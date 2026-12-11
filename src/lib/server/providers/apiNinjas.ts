// API Ninjas Gold Price API (GOLD_API_KEY).
//   Spot:       GET https://api.api-ninjas.com/v1/goldspot
//   Historical: GET https://api.api-ninjas.com/v1/goldpricehistorical  (premium plan)
//   Free:       GET https://api.api-ninjas.com/v1/goldprice  (COMEX gold futures price, { price, updated })

import type { GoldQuote, Observation } from "../../types";
import { env } from "../env";
import { fetchJson, num, unixToIso, UpstreamError } from "../http";

const BASE = "https://api.api-ninjas.com/v1";

type Json = Record<string, unknown>;

function first(json: unknown): Json {
  const obj = Array.isArray(json) ? json[0] : json;
  if (!obj || typeof obj !== "object") throw new UpstreamError("API Ninjas: empty response");
  return obj as Json;
}

export function parseApiNinjasSpot(json: unknown, nowMs = Date.now()): GoldQuote {
  const o = first(json);
  if (typeof o.error === "string") throw new UpstreamError(`API Ninjas: ${o.error}`);
  const price = num(o.price);
  if (price === null || price <= 0) throw new UpstreamError("API Ninjas: response has no valid price");
  const prevClose = num(o.previous_close ?? o.prev_close);
  let change = num(o.change_24h);
  let changePct = num(o.change_24h_percent);
  if (change === null && prevClose) change = price - prevClose;
  if (changePct === null && change !== null && prevClose) changePct = (change / prevClose) * 100;
  const updated = num(o.updated ?? o.timestamp);
  const status = typeof o.market_status === "string" ? o.market_status.toLowerCase() : "";
  return {
    time: updated ? unixToIso(updated) : new Date(nowMs).toISOString(),
    priceUsdOz: price,
    change24h: change,
    change24hPct: changePct,
    high24h: num(o.high_24h),
    low24h: num(o.low_24h),
    prevClose,
    bid: num(o.bid),
    ask: num(o.ask),
    marketStatus: status === "open" ? "open" : status === "closed" ? "closed" : "unknown",
  };
}

export async function fetchApiNinjasSpot(): Promise<GoldQuote> {
  const key = env.GOLD_API_KEY;
  if (!key) throw new UpstreamError("GOLD_API_KEY is not set");
  const params = new URLSearchParams({ currency: "USD", unit: "troy_ounce" });
  const json = await fetchJson(`${BASE}/goldspot?${params}`, {
    label: "API Ninjas goldspot",
    headers: { "X-Api-Key": key },
  });
  return parseApiNinjasSpot(json);
}

/** Free-tier fallback: front-month gold futures price. Close to spot, but not the same thing. */
export async function fetchApiNinjasGoldPrice(): Promise<GoldQuote> {
  const key = env.GOLD_API_KEY;
  if (!key) throw new UpstreamError("GOLD_API_KEY is not set");
  const json = await fetchJson(`${BASE}/goldprice`, {
    label: "API Ninjas goldprice",
    headers: { "X-Api-Key": key },
  });
  return parseApiNinjasSpot(json);
}

/** Map `{ time, open, high, low, close, volume }` bars to daily closes, ascending. */
export function parseApiNinjasHistory(json: unknown): Observation[] {
  if (!Array.isArray(json)) {
    const msg = json && typeof json === "object" ? (json as Json).error : undefined;
    throw new UpstreamError(`API Ninjas history: ${typeof msg === "string" ? msg : "unexpected response"}`);
  }
  const byDate = new Map<string, Observation>();
  const rows = json
    .map((r: Json) => {
      const t = num(r.time);
      const iso = t !== null ? unixToIso(t) : typeof r.time === "string" ? new Date(r.time).toISOString() : null;
      return { iso, close: num(r.close) };
    })
    .filter((r): r is { iso: string; close: number } => !!r.iso && r.close !== null && r.close > 0)
    .sort((a, b) => (a.iso < b.iso ? -1 : 1));
  // Results can come newest-first, so sort, then keep the last bar of each day.
  for (const r of rows) byDate.set(r.iso.slice(0, 10), { date: r.iso.slice(0, 10), value: r.close });
  return [...byDate.values()];
}

export async function fetchApiNinjasHistory(start: Date, end: Date): Promise<Observation[]> {
  const key = env.GOLD_API_KEY;
  if (!key) throw new UpstreamError("GOLD_API_KEY is not set");
  const params = new URLSearchParams({
    period: "1d",
    start: String(Math.floor(start.getTime() / 1000)),
    end: String(Math.floor(end.getTime() / 1000)),
  });
  const json = await fetchJson(`${BASE}/goldpricehistorical?${params}`, {
    label: "API Ninjas goldpricehistorical",
    headers: { "X-Api-Key": key },
    timeoutMs: 15_000,
  });
  const obs = parseApiNinjasHistory(json);
  if (obs.length < 2) throw new UpstreamError(`API Ninjas history: only ${obs.length} bars returned`);
  return obs;
}

