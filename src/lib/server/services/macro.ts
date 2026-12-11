import { MACRO_SERIES, TTL, type MacroSeriesId } from "../../constants";
import { bpsChange, resample, sliceRange, yoyPercent, type Frequency } from "../../analytics";
import type { DataStatus, Envelope, MacroSummaryItem, Observation, SeriesMeta } from "../../types";
import { cached } from "../cache";
import { DEMO_NOTICE, demoSeries } from "../demo";
import { env } from "../env";
import { fetchFredSeries, monthsBefore } from "../providers/fred";
import { fetchTwelveDataDaily } from "../providers/twelveData";

/** Earliest date requested from FRED. Every series is cached whole and sliced locally. */
const HISTORY_START = "1950-01-01";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

export interface MacroSeries {
  id: MacroSeriesId;
  observations: Observation[];
  status: DataStatus;
  provider: string;
  seriesId: string;
  symbol?: string;
  fetchedAt: number;
  missingDropped: number;
  attempts: string[];
  notice?: string;
}

function demo(id: MacroSeriesId, attempts: string[], why?: string): MacroSeries {
  return {
    id,
    observations: demoSeries(id),
    status: "demo",
    provider: "Demo Mode",
    seriesId: `DEMO_${id}`,
    symbol: id === "DOLLAR" ? "DEMO" : undefined,
    fetchedAt: Date.now(),
    missingDropped: 0,
    attempts,
    notice: why ?? DEMO_NOTICE,
  };
}

/** CPI YoY: fetch CPIAUCSL from 13 months before `start` so every month in range has a t-12 value. */
async function loadCpiYoY(start: string) {
  const raw = await fetchFredSeries("CPIAUCSL", monthsBefore(start, 13));
  const yoy = yoyPercent(raw.observations).filter((p) => p.date >= start.slice(0, 7) + "-01");
  return { observations: yoy.map((p) => ({ date: p.date, value: Math.round(p.value * 1000) / 1000 })), missingDropped: raw.missingDropped };
}

async function loadFred(id: MacroSeriesId, fredId: string, attempts: string[]): Promise<MacroSeries | null> {
  const def = MACRO_SERIES[id];
  const ttl = def.frequency === "monthly" ? TTL.fredMonthly : TTL.fredDaily;
  try {
    const r = await cached(
      `fred:${fredId}`,
      () => (fredId === "CPIAUCSL" ? loadCpiYoY("1948-01-01") : fetchFredSeries(fredId, HISTORY_START)),
      { ttlSeconds: ttl },
    );
    return {
      id,
      observations: r.value.observations,
      status: r.fresh ? "delayed" : "stale",
      provider: "FRED (St. Louis Fed)",
      seriesId: fredId,
      symbol: id === "DOLLAR" ? fredId : undefined,
      fetchedAt: r.fetchedAt,
      missingDropped: r.value.missingDropped,
      attempts,
      notice: r.fresh ? undefined : `FRED unavailable, showing last good data. ${r.error ?? ""}`.trim(),
    };
  } catch (e) {
    attempts.push(errMsg(e));
    return null;
  }
}

export async function loadMacro(id: MacroSeriesId): Promise<MacroSeries> {
  const attempts: string[] = [];

  if (id === "DOLLAR") {
    if (env.MARKET_DATA_API_KEY) {
      const symbol = env.MARKET_DATA_DXY_SYMBOL;
      try {
        const r = await cached(`dollar:td:${symbol}`, () => fetchTwelveDataDaily(symbol), {
          ttlSeconds: TTL.dollar,
          cooldownSeconds: 6 * 60 * 60,
        });
        return {
          id,
          observations: r.value,
          status: r.fresh ? "delayed" : "stale",
          provider: "Twelve Data",
          seriesId: symbol,
          symbol: "DXY",
          fetchedAt: r.fetchedAt,
          missingDropped: 0,
          attempts,
          notice: r.fresh ? undefined : `Market data unavailable, showing last good data. ${r.error ?? ""}`.trim(),
        };
      } catch (e) {
        attempts.push(errMsg(e));
      }
    }
    if (env.FRED_API_KEY) {
      const r = await loadFred(id, "DTWEXBGS", attempts);
      if (r) {
        r.notice = [
          r.notice,
          "Showing the Fed's broad trade-weighted dollar index (DTWEXBGS), not ICE DXY. Add a market-data key for DXY.",
        ]
          .filter(Boolean)
          .join(" ");
        return r;
      }
    }
    return demo(id, attempts);
  }

  if (!env.FRED_API_KEY) return demo(id, attempts);
  const r = await loadFred(id, MACRO_SERIES[id].fredId, attempts);
  return r ?? demo(id, attempts, `FRED request failed, so simulated sample data is shown. ${attempts.join("; ")}`);
}

export async function macroEnvelope(
  id: MacroSeriesId,
  opts: { start?: string; end?: string; freq: Frequency },
): Promise<Envelope<Observation, SeriesMeta>> {
  const s = await loadMacro(id);
  const def = MACRO_SERIES[id];
  const freq = def.frequency === "monthly" && opts.freq !== "monthly" ? "daily" : opts.freq;
  const observations = resample(sliceRange(s.observations, opts.start, opts.end), freq);
  return {
    status: s.status,
    provider: s.provider,
    seriesId: s.seriesId,
    updatedAt: new Date(s.fetchedAt).toISOString(),
    observations,
    notice: s.notice,
    meta: {
      label: id === "DOLLAR" && s.symbol === "DXY" ? "ICE U.S. Dollar Index (DXY)" : id === "DOLLAR" && s.symbol === "DTWEXBGS" ? "Nominal Broad U.S. Dollar Index (DTWEXBGS)" : def.label,
      frequency: def.frequency,
      missingDropped: s.missingDropped,
      firstDate: s.observations[0]?.date,
      lastDate: s.observations[s.observations.length - 1]?.date,
      attempts: s.attempts,
      symbol: s.symbol,
      resampled: freq,
    },
  };
}

const SUMMARY_IDS: MacroSeriesId[] = ["DGS10", "DFII10", "DFF", "FEDFUNDS", "CPI_YOY", "DOLLAR"];

export async function macroSummary(): Promise<MacroSummaryItem[]> {
  const all = await Promise.all(SUMMARY_IDS.map((id) => loadMacro(id)));
  return all.map((s) => {
    const def = MACRO_SERIES[s.id];
    const obs = s.observations;
    const latest = obs[obs.length - 1] ?? null;
    const previous = obs[obs.length - 2] ?? null;
    let change: number | null = null;
    let changeUnit: MacroSummaryItem["changeUnit"] = "bps";
    if (latest && previous) {
      if (def.kind === "index") {
        change = ((latest.value - previous.value) / previous.value) * 100;
        changeUnit = "%";
      } else if (s.id === "CPI_YOY") {
        change = latest.value - previous.value;
        changeUnit = "pp";
      } else {
        change = bpsChange(latest.value, previous.value);
      }
    }
    const sparkLen = def.frequency === "monthly" ? 36 : 130;
    return {
      id: s.id,
      label: s.id === "DOLLAR" && s.symbol === "DTWEXBGS" ? "Broad Dollar Index (DTWEXBGS)" : s.id === "DOLLAR" && s.symbol === "DXY" ? "U.S. Dollar Index (DXY)" : def.label,
      shortLabel: s.id === "DOLLAR" && s.symbol ? `Dollar (${s.symbol})` : def.shortLabel,
      kind: def.kind,
      status: s.status,
      provider: s.provider,
      seriesId: s.seriesId,
      latest,
      previous,
      change,
      changeUnit,
      spark: obs.slice(-sparkLen),
      notice: s.notice,
    };
  });
}
