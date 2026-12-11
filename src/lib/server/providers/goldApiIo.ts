// GoldAPI.io backup spot quote (GOLDAPI_IO_KEY). Free tier is small, so it is cached for hours.
//   GET https://www.goldapi.io/api/XAU/USD   header: x-access-token

import type { GoldQuote } from "../../types";
import { env } from "../env";
import { fetchJson, num, unixToIso, UpstreamError } from "../http";

export function parseGoldApiIo(json: unknown, nowMs = Date.now()): GoldQuote {
  if (!json || typeof json !== "object") throw new UpstreamError("GoldAPI.io: empty response");
  const o = json as Record<string, unknown>;
  if (typeof o.error === "string") throw new UpstreamError(`GoldAPI.io: ${o.error}`);
  const price = num(o.price);
  if (price === null || price <= 0) throw new UpstreamError("GoldAPI.io: response has no valid price");
  const prev = num(o.prev_close_price);
  let ch = num(o.ch);
  let chp = num(o.chp);
  if (ch === null && prev) ch = price - prev;
  if (chp === null && ch !== null && prev) chp = (ch / prev) * 100;
  const ts = num(o.timestamp);
  // GoldAPI timestamps are seconds; guard against milliseconds just in case.
  const time = ts ? unixToIso(ts > 1e12 ? ts / 1000 : ts) : new Date(nowMs).toISOString();
  return {
    time,
    priceUsdOz: price,
    change24h: ch,
    change24hPct: chp,
    high24h: num(o.high_price),
    low24h: num(o.low_price),
    prevClose: prev,
    bid: num(o.bid),
    ask: num(o.ask),
    marketStatus: "unknown",
  };
}

export async function fetchGoldApiIo(): Promise<GoldQuote> {
  const key = env.GOLDAPI_IO_KEY;
  if (!key) throw new UpstreamError("GOLDAPI_IO_KEY is not set");
  const json = await fetchJson("https://www.goldapi.io/api/XAU/USD", {
    label: "GoldAPI.io",
    headers: { "x-access-token": key },
  });
  return parseGoldApiIo(json);
}
