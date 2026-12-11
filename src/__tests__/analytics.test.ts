import { describe, expect, it } from "vitest";
import {
  alignAsOf,
  bpsChange,
  changes,
  normalize,
  pearson,
  resample,
  yoyPercent,
} from "@/lib/analytics";
import { GRAMS_PER_TROY_OUNCE } from "@/lib/constants";
import { convertUsdOz } from "@/lib/units";

describe("pearson", () => {
  it("is 1 for a perfect positive line and -1 for a perfect negative line", () => {
    expect(pearson([1, 2, 3, 4], [2, 4, 6, 8])).toBeCloseTo(1, 12);
    expect(pearson([1, 2, 3, 4], [8, 6, 4, 2])).toBeCloseTo(-1, 12);
  });
  it("matches a hand-computed value", () => {
    // x = 1..5, y = [2, 4, 5, 4, 5] -> r = 0.7745966692
    expect(pearson([1, 2, 3, 4, 5], [2, 4, 5, 4, 5])).toBeCloseTo(0.7745966692, 9);
  });
  it("is null when undefined", () => {
    expect(pearson([1, 2], [3, 4])).toBeNull();
    expect(pearson([1, 1, 1], [3, 4, 5])).toBeNull();
  });
});

describe("yoyPercent", () => {
  it("computes ((cpi[t] - cpi[t-12]) / cpi[t-12]) * 100", () => {
    const obs = [
      { date: "2024-01-01", value: 300 },
      { date: "2024-02-01", value: 301 },
      { date: "2025-01-01", value: 309 },
      { date: "2025-02-01", value: 310.03 },
    ];
    const yoy = yoyPercent(obs);
    expect(yoy.map((p) => p.date)).toEqual(["2025-01-01", "2025-02-01"]);
    expect(yoy[0].value).toBeCloseTo(3, 10);
    expect(yoy[1].value).toBeCloseTo(3, 10);
  });
  it("skips months with no value 12 months earlier", () => {
    expect(yoyPercent([{ date: "2025-03-01", value: 1 }])).toEqual([]);
  });
});

describe("bpsChange", () => {
  it("converts percentage-point moves to basis points", () => {
    expect(bpsChange(4.25, 4.18)).toBe(7);
    expect(bpsChange(3.9, 4.0)).toBe(-10);
  });
});

describe("units", () => {
  it("uses 31.1034768 grams per troy ounce", () => {
    expect(convertUsdOz(GRAMS_PER_TROY_OUNCE, 1, "USD", "gram")).toBeCloseTo(1, 12);
    expect(convertUsdOz(1000, 0.376, "BHD", "troy_ounce")).toBeCloseTo(376, 10);
    expect(convertUsdOz(3110.34768, 0.376, "BHD", "gram")).toBeCloseTo(37.6, 10);
  });
});

describe("alignment and resampling", () => {
  it("as-of joins daily series within tolerance", () => {
    const a = [
      { date: "2025-01-02", value: 1 },
      { date: "2025-01-03", value: 2 },
      { date: "2025-01-06", value: 3 },
    ];
    const b = [
      { date: "2025-01-02", value: 10 },
      { date: "2025-01-06", value: 30 },
    ];
    expect(alignAsOf(a, b)).toEqual([
      { date: "2025-01-02", a: 1, b: 10 },
      { date: "2025-01-06", a: 3, b: 30 },
    ]);
  });
  it("pairs a monthly series with the same month's last daily value", () => {
    const daily = [
      { date: "2025-01-30", value: 100 },
      { date: "2025-01-31", value: 101 },
      { date: "2025-02-27", value: 110 },
      { date: "2025-02-28", value: 111 },
    ];
    const monthly = [
      { date: "2025-01-01", value: 3.0 },
      { date: "2025-02-01", value: 2.8 },
    ];
    expect(alignAsOf(daily, monthly)).toEqual([
      { date: "2025-01-01", a: 101, b: 3.0 },
      { date: "2025-02-01", a: 111, b: 2.8 },
    ]);
  });
  it("keeps the last observation of each week", () => {
    const s = [
      { date: "2025-01-06", value: 1 },
      { date: "2025-01-10", value: 2 },
      { date: "2025-01-13", value: 3 },
    ];
    expect(resample(s, "weekly").map((p) => p.value)).toEqual([2, 3]);
  });
  it("normalizes to base 100 and refuses non-positive bases", () => {
    expect(normalize([{ date: "a", value: 50 }, { date: "b", value: 75 }])!.map((p) => p.value)).toEqual([100, 150]);
    expect(normalize([{ date: "a", value: -0.5 }, { date: "b", value: 1 }])).toBeNull();
  });
  it("uses log returns for prices and differences for rates", () => {
    const pts = [
      { date: "1", a: 100, b: 4.0 },
      { date: "2", a: 110, b: 4.1 },
    ];
    const { xs, ys } = changes(pts, "index", "rate");
    expect(xs[0]).toBeCloseTo(Math.log(1.1), 12);
    expect(ys[0]).toBeCloseTo(0.1, 12);
  });
});

describe("period returns", () => {
  it("clamps month shifts to the month length", async () => {
    const { shiftMonths } = await import("@/lib/analytics");
    expect(shiftMonths("2026-03-31", -1)).toBe("2026-02-28");
    expect(shiftMonths("2026-01-15", -12)).toBe("2025-01-15");
    expect(shiftMonths("2026-12-11", -6)).toBe("2026-06-11");
  });

  it("measures returns from the last close on or before each start date", async () => {
    const { periodReturns } = await import("@/lib/analytics");
    const series = [
      { date: "2025-12-11", value: 80 },
      { date: "2025-12-31", value: 90 },
      { date: "2026-11-10", value: 95 },
      { date: "2026-12-04", value: 98 },
      { date: "2026-12-11", value: 100 },
    ];
    const r = Object.fromEntries(periodReturns(series).map((p) => [p.key, p]));
    expect(r["1W"].from).toBe("2026-12-04");
    expect(r["1W"].pct).toBeCloseTo((100 / 98 - 1) * 100, 9);
    expect(r.YTD.from).toBe("2025-12-31");
    expect(r.YTD.pct).toBeCloseTo((100 / 90 - 1) * 100, 9);
    expect(r["1Y"].pct).toBeCloseTo(25, 9);
    // No close within a week of 11 Jun or 11 Sep, so those periods stay empty.
    expect(r["6M"].pct).toBeNull();
    expect(r["3M"].pct).toBeNull();
    expect(r["1M"].from).toBe("2026-11-10");
  });
});
