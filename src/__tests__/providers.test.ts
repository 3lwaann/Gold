import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseFredObservations } from "@/lib/server/providers/fred";
import { parseApiNinjasHistory, parseApiNinjasSpot } from "@/lib/server/providers/apiNinjas";
import { parseGoldApiIo } from "@/lib/server/providers/goldApiIo";
import { parseFrankfurter } from "@/lib/server/providers/frankfurter";
import { parseTwelveData } from "@/lib/server/providers/twelveData";
import { mergeNews, parseRss } from "@/lib/server/providers/news";
import { __resetCache, cached } from "@/lib/server/cache";
import { redact } from "@/lib/server/http";

describe("FRED parsing", () => {
  it("drops '.' values instead of turning them into 0, and counts them", () => {
    const r = parseFredObservations({
      observations: [
        { date: "2025-01-02", value: "4.57" },
        { date: "2025-01-01", value: "." },
        { date: "2025-01-03", value: "4.60" },
        { date: "2025-01-04", value: "" },
      ],
    });
    expect(r.observations).toEqual([
      { date: "2025-01-02", value: 4.57 },
      { date: "2025-01-03", value: 4.6 },
    ]);
    expect(r.missingDropped).toBe(2);
    expect(r.observations.some((o) => o.value === 0)).toBe(false);
  });
  it("throws on an error payload", () => {
    expect(() => parseFredObservations({ error_message: "Bad Request. The series does not exist." })).toThrow(
      /does not exist/,
    );
  });
});

describe("API Ninjas", () => {
  it("parses a goldspot response", () => {
    const q = parseApiNinjasSpot({
      price: 4100.5,
      bid: 4100.1,
      ask: 4100.9,
      previous_close: 4080.5,
      change_24h: 20,
      change_24h_percent: 0.49,
      high_24h: 4110,
      low_24h: 4070,
      market_status: "open",
      updated: 1765465200,
    });
    expect(q.priceUsdOz).toBe(4100.5);
    expect(q.change24hPct).toBe(0.49);
    expect(q.marketStatus).toBe("open");
    expect(q.time).toBe(new Date(1765465200 * 1000).toISOString());
  });
  it("derives change from previous_close when missing", () => {
    const q = parseApiNinjasSpot({ price: 110, previous_close: 100, updated: 1 });
    expect(q.change24h).toBe(10);
    expect(q.change24hPct).toBeCloseTo(10, 12);
    expect(q.marketStatus).toBe("unknown");
  });
  it("rejects responses without a price", () => {
    expect(() => parseApiNinjasSpot({ error: "Invalid API Key." })).toThrow(/Invalid API Key/);
  });
  it("sorts historical bars ascending and keeps closes", () => {
    const obs = parseApiNinjasHistory([
      { time: 1735862400, open: 1, high: 1, low: 1, close: 2650, volume: 1 },
      { time: 1735776000, open: 1, high: 1, low: 1, close: 2640, volume: 1 },
    ]);
    expect(obs).toEqual([
      { date: "2025-01-02", value: 2640 },
      { date: "2025-01-03", value: 2650 },
    ]);
  });
});

describe("GoldAPI.io", () => {
  it("parses price, change and timestamp", () => {
    const q = parseGoldApiIo({ price: 4000, prev_close_price: 3960, ch: 40, chp: 1.01, timestamp: 1765465200 });
    expect(q.priceUsdOz).toBe(4000);
    expect(q.change24h).toBe(40);
    expect(q.prevClose).toBe(3960);
    expect(q.time).toBe(new Date(1765465200 * 1000).toISOString());
  });
});

describe("Frankfurter", () => {
  it("handles v1 latest", () => {
    expect(parseFrankfurter({ amount: 1, base: "USD", date: "2026-12-10", rates: { BHD: 0.376 } })).toEqual([
      { date: "2026-12-10", value: 0.376 },
    ]);
  });
  it("handles v1 time series", () => {
    expect(
      parseFrankfurter({ rates: { "2026-01-02": { BHD: 0.376 }, "2026-01-01": { BHD: 0.3761 } } }),
    ).toEqual([
      { date: "2026-01-01", value: 0.3761 },
      { date: "2026-01-02", value: 0.376 },
    ]);
  });
  it("handles v2 single and list shapes", () => {
    expect(parseFrankfurter({ date: "2026-11-01", base: "USD", quote: "BHD", rate: 0.376 })).toEqual([
      { date: "2026-11-01", value: 0.376 },
    ]);
    expect(
      parseFrankfurter([
        { date: "2026-10-01", base: "USD", quote: "BHD", rate: 0.376 },
        { date: "2026-10-01", base: "USD", quote: "EUR", rate: 0.9 },
      ]),
    ).toEqual([{ date: "2026-10-01", value: 0.376 }]);
  });
  it("returns nothing when BHD is absent", () => {
    expect(parseFrankfurter({ date: "2026-12-10", rates: { EUR: 0.9 } })).toEqual([]);
  });
});

describe("Twelve Data", () => {
  it("parses values and throws on errors", () => {
    expect(
      parseTwelveData(
        { status: "ok", values: [{ datetime: "2025-01-03", close: "2650.1" }, { datetime: "2025-01-02", close: "2640" }] },
        "td",
      ),
    ).toEqual([
      { date: "2025-01-02", value: 2640 },
      { date: "2025-01-03", value: 2650.1 },
    ]);
    expect(() => parseTwelveData({ status: "error", message: "symbol not available on your plan" }, "td")).toThrow(
      /not available/,
    );
  });
});

describe("RSS", () => {
  const xml = `<?xml version="1.0"?><rss version="2.0"><channel><title>Feed</title>
    <item><title>Gold hits record high - Reuters</title><link>https://example.com/a</link>
      <pubDate>Wed, 10 Dec 2026 10:00:00 GMT</pubDate><source url="https://reuters.com">Reuters</source></item>
    <item><title>Bad link</title><link>javascript:alert(1)</link></item>
    <item><title>Gold hits record high</title><link>https://example.com/dup</link>
      <pubDate>Wed, 10 Dec 2026 09:00:00 GMT</pubDate></item>
  </channel></rss>`;
  it("strips the source suffix, rejects unsafe links and dedupes", () => {
    const items = parseRss(xml, "Gold market");
    expect(items[0]).toMatchObject({ title: "Gold hits record high", source: "Reuters", link: "https://example.com/a" });
    expect(items.find((i) => i.title === "Bad link")).toBeUndefined();
    expect(mergeNews([items])).toHaveLength(1);
  });
});

describe("cache", () => {
  beforeEach(() => {
    __resetCache();
    vi.useFakeTimers();
  });
  afterEach(() => vi.useRealTimers());

  it("coalesces concurrent calls and serves stale data when the upstream fails", async () => {
    let calls = 0;
    const ok = async () => {
      calls++;
      return calls;
    };
    const [a, b] = await Promise.all([cached("k", ok, { ttlSeconds: 60 }), cached("k", ok, { ttlSeconds: 60 })]);
    expect(a.value).toBe(1);
    expect(b.value).toBe(1);
    expect(calls).toBe(1);

    vi.advanceTimersByTime(61_000);
    const failing = async (): Promise<number> => {
      calls++;
      throw new Error("down");
    };
    const stale = await cached("k", failing, { ttlSeconds: 60 });
    expect(stale.value).toBe(1);
    expect(stale.fresh).toBe(false);

    // During cooldown the failing upstream is not called again.
    const before = calls;
    await cached("k", failing, { ttlSeconds: 60 });
    expect(calls).toBe(before);
  });
});

describe("redact", () => {
  it("hides api keys in URLs", () => {
    expect(redact("https://x/y?series_id=DGS10&api_key=SECRET&file_type=json")).toBe(
      "https://x/y?series_id=DGS10&api_key=***&file_type=json",
    );
  });
});
