import { LIVE_QUOTE_MAX_AGE, TTL, type Currency, type Unit } from "../../constants";
import { resample, sliceRange, type Frequency } from "../../analytics";
import type {
  DataStatus,
  Envelope,
  GoldQuote,
  GoldSpotMeta,
  Observation,
  PriceBlock,
  SeriesMeta,
} from "../../types";
import { convertNullable, convertUsdOz } from "../../units";
import { cached } from "../cache";
import { DEMO_NOTICE, demoSeries } from "../demo";
import { env } from "../env";
import { UpstreamError } from "../http";
import { fetchApiNinjasGoldPrice, fetchApiNinjasHistory, fetchApiNinjasSpot } from "../providers/apiNinjas";
import { fetchFredSeries } from "../providers/fred";
import { fetchGoldApiIo } from "../providers/goldApiIo";
import { fetchTwelveDataDaily, fetchTwelveDataQuote } from "../providers/twelveData";
import { fxAsOf, getFxLatest, getFxSeries } from "./fx";

const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));

/* ------------------------------------------------------------------ history */

export interface GoldHistory {
  observations: Observation[];
  provider: string;
  seriesId: string;
  status: DataStatus;
  fetchedAt: number;
  attempts: string[];
  notice?: string;
}

/** Daily USD/oz closes from the first provider that works, else demo data. */
export async function loadGoldDaily(): Promise<GoldHistory> {
  const attempts: string[] = [];
  const now = new Date();

  const tryProvider = async (
    key: string,
    provider: string,
    seriesId: string,
    loader: () => Promise<Observation[]>,
    ttlSeconds: number,
    cooldownSeconds: number,
  ): Promise<GoldHistory | null> => {
    try {
      const r = await cached(key, loader, { ttlSeconds, cooldownSeconds });
      return {
        observations: r.value,
        provider,
        seriesId,
        status: r.fresh ? "delayed" : "stale",
        fetchedAt: r.fetchedAt,
        attempts,
        notice: r.fresh ? undefined : `Upstream unavailable, showing last good data. ${r.error ?? ""}`.trim(),
      };
    } catch (e) {
      attempts.push(errMsg(e));
      return null;
    }
  };

  if (env.GOLD_API_KEY) {
    const start = new Date(now.getTime() - 20 * 365.25 * 86_400_000);
    const r = await tryProvider(
      "gold:hist:ninjas",
      "API Ninjas (goldpricehistorical, 1d)",
      "XAU/USD",
      () => fetchApiNinjasHistory(start, now),
      TTL.goldHistory,
      6 * 60 * 60,
    );
    if (r) return r;
  }
  if (env.MARKET_DATA_API_KEY) {
    const r = await tryProvider(
      "gold:hist:twelvedata",
      "Twelve Data (XAU/USD, 1day)",
      "XAU/USD",
      () => fetchTwelveDataDaily("XAU/USD"),
      TTL.goldHistory,
      30 * 60,
    );
    if (r) return r;
  }
  if (env.FRED_API_KEY) {
    const id = env.FRED_GOLD_SERIES_ID;
    const r = await tryProvider(
      `gold:hist:fred:${id}`,
      `FRED (${id})`,
      id,
      async () => {
        const s = await fetchFredSeries(id, "1968-01-01");
        if (s.observations.length < 2) throw new UpstreamError(`FRED ${id}: no observations`);
        return s.observations;
      },
      TTL.fredMonthly,
      24 * 60 * 60,
    );
    if (r) return r;
  }

  const hasAnyKey = env.GOLD_API_KEY || env.MARKET_DATA_API_KEY || env.FRED_API_KEY;
  return {
    observations: demoSeries("GOLD", now),
    provider: "Demo Mode",
    seriesId: "DEMO_GOLD",
    status: "demo",
    fetchedAt: now.getTime(),
    attempts,
    notice: hasAnyKey
      ? "No configured provider returned gold history, so simulated sample data is shown. See Methodology for details."
      : DEMO_NOTICE,
  };
}

export async function goldHistoryEnvelope(opts: {
  start?: string;
  end?: string;
  freq: Frequency;
  currency: Currency;
  unit: Unit;
}): Promise<Envelope<Observation, SeriesMeta>> {
  const hist = await loadGoldDaily();
  const fx = opts.currency === "BHD" ? await getFxSeries() : null;
  const sliced = resample(sliceRange(hist.observations, opts.start, opts.end), opts.freq);
  const cursor = { i: 0 };
  const observations = sliced.map((p) => ({
    date: p.date,
    value: round(convertUsdOz(p.value, fx ? fxAsOf(fx.observations, p.date, cursor) : 1, opts.currency, opts.unit)),
  }));
  const notices = [hist.notice, fx?.source === "peg" ? fx.notice : undefined].filter(Boolean);
  return {
    status: hist.status,
    provider: hist.provider,
    seriesId: hist.seriesId,
    updatedAt: new Date(hist.fetchedAt).toISOString(),
    observations,
    notice: notices.length ? notices.join(" ") : undefined,
    meta: {
      label: "Gold",
      firstDate: hist.observations[0]?.date,
      lastDate: hist.observations[hist.observations.length - 1]?.date,
      attempts: hist.attempts,
      currency: opts.currency,
      unit: opts.unit,
      resampled: opts.freq,
      fx: fx ? { provider: fx.provider, source: fx.source, status: fx.status } : undefined,
    },
  };
}

/* -------------------------------------------------------------------- spot */

/** Rough OTC/COMEX schedule: closed from Friday 22:00 UTC to Sunday 22:00 UTC. */
export function scheduleMarketStatus(d: Date): "open" | "closed" {
  const day = d.getUTCDay();
  const h = d.getUTCHours();
  if (day === 6) return "closed";
  if (day === 5 && h >= 22) return "closed";
  if (day === 0 && h < 22) return "closed";
  return "open";
}

interface SpotPick {
  quote: GoldQuote;
  provider: string;
  status: DataStatus;
  fetchedAt: number;
  notice?: string;
  marketStatusEstimated: boolean;
}

async function pickSpot(attempts: string[]): Promise<SpotPick> {
  const now = Date.now();
  const fromQuote = (
    r: { value: GoldQuote; fresh: boolean; fetchedAt: number; error?: string },
    provider: string,
  ): SpotPick => {
    const age = (now - Date.parse(r.value.time)) / 1000;
    const status: DataStatus = !r.fresh ? "stale" : age <= LIVE_QUOTE_MAX_AGE ? "live" : "delayed";
    let notice: string | undefined;
    if (!r.fresh) notice = `Provider unavailable, showing the last good quote. ${r.error ?? ""}`.trim();
    else if (status === "delayed")
      notice = `Quote is ${formatAge(age)} old (provider delay, cache budget, or market closed).`;
    const est = r.value.marketStatus === "unknown";
    const quote = est ? { ...r.value, marketStatus: scheduleMarketStatus(new Date()) } : r.value;
    return { quote, provider, status, fetchedAt: r.fetchedAt, notice, marketStatusEstimated: est };
  };

  if (env.GOLD_API_KEY) {
    try {
      const r = await cached("gold:spot:ninjas", fetchApiNinjasSpot, { ttlSeconds: TTL.goldSpot });
      return fromQuote(r, "API Ninjas (goldspot)");
    } catch (e) {
      attempts.push(errMsg(e));
    }
  }
  if (env.MARKET_DATA_API_KEY) {
    try {
      const r = await cached("gold:spot:twelvedata", () => fetchTwelveDataQuote("XAU/USD"), {
        ttlSeconds: TTL.twelveDataQuote,
      });
      return fromQuote(r, "Twelve Data (XAU/USD quote)");
    } catch (e) {
      attempts.push(errMsg(e));
    }
  }
  if (env.GOLD_API_KEY) {
    try {
      const r = await cached("gold:spot:ninjas-futures", fetchApiNinjasGoldPrice, { ttlSeconds: TTL.goldSpot });
      const pick = fromQuote(r, "API Ninjas (goldprice, COMEX futures)");
      // The free endpoint has no daily change: compare with the latest earlier daily close if we have one.
      if (pick.quote.change24h === null) {
        const hist = await loadGoldDaily();
        if (hist.status !== "demo") {
          const day = pick.quote.time.slice(0, 10);
          const prev = [...hist.observations].reverse().find((o) => o.date < day);
          if (prev) {
            const ch = pick.quote.priceUsdOz - prev.value;
            pick.quote = { ...pick.quote, prevClose: prev.value, change24h: ch, change24hPct: (ch / prev.value) * 100 };
          }
        }
      }
      pick.notice = [pick.notice, "Free API Ninjas plan: this is the front-month gold futures price, which runs slightly above spot."]
        .filter(Boolean)
        .join(" ");
      return pick;
    } catch (e) {
      attempts.push(errMsg(e));
    }
  }
  if (env.GOLDAPI_IO_KEY) {
    try {
      const r = await cached("gold:spot:goldapi", fetchGoldApiIo, {
        ttlSeconds: TTL.goldApiIo,
        cooldownSeconds: 30 * 60,
      });
      return fromQuote(r, "GoldAPI.io");
    } catch (e) {
      attempts.push(errMsg(e));
    }
  }

  // Last resort: latest daily close from the history chain (or demo data).
  const hist = await loadGoldDaily();
  attempts.push(...hist.attempts.filter((a) => !attempts.includes(a)));
  const obs = hist.observations;
  const last = obs[obs.length - 1];
  const prev = obs[obs.length - 2];
  const change = last && prev ? last.value - prev.value : null;
  const quote: GoldQuote = {
    // Daily closes carry no time of day: use 21:00 UTC, but never a time in the future.
    time: new Date(Math.min(Date.parse(last.date + "T21:00:00Z"), now)).toISOString(),
    priceUsdOz: last.value,
    change24h: change,
    change24hPct: change !== null && prev ? (change / prev.value) * 100 : null,
    high24h: null,
    low24h: null,
    prevClose: prev?.value ?? null,
    bid: null,
    ask: null,
    marketStatus: scheduleMarketStatus(new Date()),
  };
  const isDemo = hist.status === "demo";
  return {
    quote,
    provider: isDemo ? "Demo Mode" : `${hist.provider}, last daily close`,
    status: isDemo ? "demo" : hist.status === "stale" ? "stale" : "delayed",
    fetchedAt: hist.fetchedAt,
    notice: isDemo
      ? hist.notice
      : "No spot provider is configured or reachable, so the latest daily close is shown. Change is versus the prior close.",
    marketStatusEstimated: true,
  };
}

export async function goldSpotEnvelope(): Promise<Envelope<GoldQuote, GoldSpotMeta & { marketStatusEstimated: boolean }>> {
  const attempts: string[] = [];
  const [pick, fx] = await Promise.all([pickSpot(attempts), getFxLatest()]);
  const q = pick.quote;

  const block = (currency: Currency, unit: Unit): PriceBlock => {
    const c = (v: number | null) => {
      const out = convertNullable(v, fx.rate, currency, unit);
      return out === null ? null : round(out);
    };
    return {
      price: c(q.priceUsdOz)!,
      change24h: c(q.change24h),
      high24h: c(q.high24h),
      low24h: c(q.low24h),
      prevClose: c(q.prevClose),
      bid: c(q.bid),
      ask: c(q.ask),
    };
  };

  const notices = [pick.notice, fx.source === "peg" ? undefined : fx.notice].filter(Boolean);
  return {
    status: pick.status,
    provider: pick.provider,
    seriesId: "XAU/USD",
    updatedAt: q.time,
    observations: [q],
    notice: notices.length ? notices.join(" ") : undefined,
    meta: {
      fx,
      prices: {
        USD: { troy_ounce: block("USD", "troy_ounce"), gram: block("USD", "gram") },
        BHD: { troy_ounce: block("BHD", "troy_ounce"), gram: block("BHD", "gram") },
      },
      quoteAgeSeconds: Math.max(0, Math.round((Date.now() - Date.parse(q.time)) / 1000)),
      attempts,
      marketStatusEstimated: pick.marketStatusEstimated,
    },
  };
}

function round(v: number): number {
  return Math.round(v * 10000) / 10000;
}

function formatAge(seconds: number): string {
  if (seconds < 3600) return `${Math.round(seconds / 60)} min`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)} h`;
  return `${Math.round(seconds / 86400)} days`;
}
