import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { __resetCache } from "@/lib/server/cache";
import { goldSpotEnvelope, goldHistoryEnvelope } from "@/lib/server/services/gold";
import { loadMacro } from "@/lib/server/services/macro";

type Handler = (url: URL, init?: RequestInit) => { status?: number; body: unknown } | undefined;

function mockFetch(handler: Handler) {
  const calls: string[] = [];
  vi.stubGlobal("fetch", async (input: string, init?: RequestInit) => {
    const url = new URL(input);
    calls.push(url.toString());
    const r = handler(url, init) ?? { status: 404, body: { error: "not mocked" } };
    return new Response(typeof r.body === "string" ? r.body : JSON.stringify(r.body), { status: r.status ?? 200 });
  });
  return calls;
}

const KEYS = ["GOLD_API_KEY", "GOLDAPI_IO_KEY", "FRED_API_KEY", "MARKET_DATA_API_KEY"];

beforeEach(() => {
  __resetCache();
  for (const k of KEYS) delete process.env[k];
});
afterEach(() => {
  vi.unstubAllGlobals();
  for (const k of KEYS) delete process.env[k];
});

describe("gold spot chain", () => {
  it("runs in Demo Mode with no keys and falls back to the CBB peg", async () => {
    mockFetch(() => undefined);
    const env = await goldSpotEnvelope();
    expect(env.status).toBe("demo");
    expect(env.meta!.fx.source).toBe("peg");
    expect(env.meta!.fx.rate).toBe(0.376);
    expect(env.meta!.fx.provider).toBe("CBB Peg (0.376 BHD/USD)");
  });

  it("uses API Ninjas, converts to BHD and grams on the server, and marks fresh quotes Live", async () => {
    process.env.GOLD_API_KEY = "test-key";
    const now = Math.floor(Date.now() / 1000);
    const calls = mockFetch((url, init) => {
      if (url.hostname === "api.api-ninjas.com" && url.pathname === "/v1/goldspot") {
        expect((init?.headers as Record<string, string>)["X-Api-Key"]).toBe("test-key");
        expect(url.searchParams.get("currency")).toBe("USD");
        expect(url.searchParams.get("unit")).toBe("troy_ounce");
        return { body: { price: 3110.34768, change_24h: 31.1034768, change_24h_percent: 1.01, market_status: "open", updated: now } };
      }
      if (url.hostname === "api.frankfurter.dev") return { body: { date: "2026-12-01", base: "USD", quote: "BHD", rate: 0.376 } };
      return undefined;
    });
    const env = await goldSpotEnvelope();
    expect(env.status).toBe("live");
    expect(env.provider).toMatch(/API Ninjas/);
    expect(env.meta!.fx.source).toBe("live");
    expect(env.meta!.prices.USD.gram.price).toBeCloseTo(100, 6);
    expect(env.meta!.prices.BHD.gram.price).toBeCloseTo(37.6, 6);
    expect(env.meta!.prices.BHD.troy_ounce.change24h).toBeCloseTo(11.6949, 3);
    // Cached: a second call does not hit the upstream again.
    const before = calls.length;
    await goldSpotEnvelope();
    expect(calls.length).toBe(before);
  });

  it("falls back to GoldAPI.io when API Ninjas fails, and labels old quotes Delayed", async () => {
    process.env.GOLD_API_KEY = "a";
    process.env.GOLDAPI_IO_KEY = "b";
    const old = Math.floor(Date.now() / 1000) - 3600;
    mockFetch((url) => {
      if (url.hostname === "api.api-ninjas.com") return { status: 403, body: { error: "Invalid API Key." } };
      if (url.hostname === "www.goldapi.io") return { body: { price: 4000, prev_close_price: 3950, ch: 50, chp: 1.27, timestamp: old } };
      return undefined;
    });
    const env = await goldSpotEnvelope();
    expect(env.provider).toBe("GoldAPI.io");
    expect(env.status).toBe("delayed");
    expect(env.meta!.attempts.join(" ")).toMatch(/HTTP 403/);
    expect(env.meta!.attempts.join(" ")).not.toContain("a&");
  });
});

describe("gold history chain", () => {
  it("falls through a premium-only API Ninjas history to Twelve Data", async () => {
    process.env.GOLD_API_KEY = "a";
    process.env.MARKET_DATA_API_KEY = "td";
    mockFetch((url) => {
      if (url.pathname === "/v1/goldpricehistorical") return { status: 400, body: { error: "This endpoint is for premium users only." } };
      if (url.hostname === "api.twelvedata.com")
        return {
          body: {
            status: "ok",
            values: [
              { datetime: "2026-12-10", close: "4200" },
              { datetime: "2026-12-09", close: "4100" },
            ],
          },
        };
      return undefined;
    });
    const env = await goldHistoryEnvelope({ freq: "daily", currency: "USD", unit: "troy_ounce" });
    expect(env.provider).toMatch(/Twelve Data/);
    expect(env.status).toBe("delayed");
    expect(env.observations).toEqual([
      { date: "2026-12-09", value: 4100 },
      { date: "2026-12-10", value: 4200 },
    ]);
    expect(env.meta!.attempts![0]).toMatch(/premium/);
  });
});

describe("macro", () => {
  it("fetches CPI from 13 months before the start and computes YoY, skipping '.'", async () => {
    process.env.FRED_API_KEY = "fred";
    const seen: URL[] = [];
    mockFetch((url) => {
      seen.push(url);
      if (url.hostname === "api.stlouisfed.org")
        return {
          body: {
            observations: [
              { date: "2024-01-01", value: "300" },
              { date: "2024-02-01", value: "." },
              { date: "2025-01-01", value: "309" },
              { date: "2025-02-01", value: "310" },
            ],
          },
        };
      return undefined;
    });
    const s = await loadMacro("CPI_YOY");
    const u = seen[0];
    expect(u.searchParams.get("series_id")).toBe("CPIAUCSL");
    expect(u.searchParams.get("file_type")).toBe("json");
    expect(u.searchParams.get("sort_order")).toBe("asc");
    expect(u.searchParams.get("observation_start")).toBe("1946-12-01");
    expect(s.status).toBe("delayed");
    expect(s.observations).toEqual([{ date: "2025-01-01", value: 3 }]);
    expect(s.missingDropped).toBe(1);
  });

  it("labels the dollar series DTWEXBGS when no market-data key is set", async () => {
    process.env.FRED_API_KEY = "fred";
    mockFetch((url) => {
      if (url.searchParams.get("series_id") === "DTWEXBGS")
        return { body: { observations: [{ date: "2026-12-01", value: "120.1" }, { date: "2026-12-02", value: "120.3" }] } };
      return undefined;
    });
    const s = await loadMacro("DOLLAR");
    expect(s.symbol).toBe("DTWEXBGS");
    expect(s.notice).toMatch(/not ICE DXY/);
  });

  it("uses DXY from the market-data provider when available", async () => {
    process.env.FRED_API_KEY = "fred";
    process.env.MARKET_DATA_API_KEY = "td";
    mockFetch((url) => {
      if (url.hostname === "api.twelvedata.com" && url.searchParams.get("symbol") === "DXY")
        return { body: { status: "ok", values: [{ datetime: "2026-12-10", close: "99.1" }, { datetime: "2026-12-09", close: "99.4" }] } };
      return undefined;
    });
    const s = await loadMacro("DOLLAR");
    expect(s.symbol).toBe("DXY");
    expect(s.provider).toBe("Twelve Data");
  });
});

describe("free-plan gold price", () => {
  it("skips premium-only goldspot and uses the Twelve Data quote", async () => {
    process.env.GOLD_API_KEY = "a";
    process.env.MARKET_DATA_API_KEY = "td";
    const now = Math.floor(Date.now() / 1000);
    mockFetch((url) => {
      if (url.pathname === "/v1/goldspot")
        return { status: 400, body: { error: "This endpoint is only available for premium subscribers." } };
      if (url.hostname === "api.twelvedata.com" && url.pathname === "/quote")
        return { body: { symbol: "XAU/USD", close: "4210.5", previous_close: "4180.5", change: "30", percent_change: "0.72", high: "4220", low: "4175", timestamp: now, is_market_open: true } };
      return undefined;
    });
    const env = await goldSpotEnvelope();
    expect(env.provider).toMatch(/Twelve Data/);
    expect(env.status).toBe("live");
    expect(env.observations[0]).toMatchObject({ priceUsdOz: 4210.5, change24h: 30, high24h: 4220, marketStatus: "open" });
  });

  it("falls back to the free API Ninjas goldprice endpoint with only a gold key", async () => {
    process.env.GOLD_API_KEY = "a";
    const now = Math.floor(Date.now() / 1000);
    mockFetch((url) => {
      if (url.pathname === "/v1/goldspot" || url.pathname === "/v1/goldpricehistorical")
        return { status: 400, body: { error: "premium only" } };
      if (url.pathname === "/v1/goldprice") return { body: { price: 4225.1, updated: now } };
      return undefined;
    });
    const env = await goldSpotEnvelope();
    expect(env.status).toBe("live");
    expect(env.provider).toMatch(/goldprice/);
    expect(env.observations[0].priceUsdOz).toBe(4225.1);
    expect(env.notice).toMatch(/futures/);
  });
});
