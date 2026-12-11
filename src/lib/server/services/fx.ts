import { BHD_PER_USD_PEG, TTL } from "../../constants";
import type { DataStatus, Envelope, FxInfo, Observation, SeriesMeta } from "../../types";
import { cached } from "../cache";
import { toIsoDate } from "../http";
import { fetchUsdBhdLatest, fetchUsdBhdRange } from "../providers/frankfurter";

export const PEG_PROVIDER = `CBB Peg (${BHD_PER_USD_PEG} BHD/USD)`;
const PEG_NOTICE =
  "Live USD/BHD was unavailable, so the Central Bank of Bahrain official peg of 0.376 BHD per USD is used.";

export async function getFxLatest(): Promise<FxInfo> {
  try {
    const r = await cached("fx:latest", fetchUsdBhdLatest, { ttlSeconds: TTL.fx });
    return {
      rate: r.value.obs.value,
      source: "live",
      provider: r.value.endpoint,
      status: r.fresh ? "delayed" : "stale",
      asOf: r.value.obs.date,
      notice: r.fresh ? undefined : `Showing the last good FX rate. ${r.error ?? ""}`.trim(),
    };
  } catch {
    return {
      rate: BHD_PER_USD_PEG,
      source: "peg",
      provider: PEG_PROVIDER,
      status: "delayed",
      asOf: toIsoDate(new Date()),
      notice: PEG_NOTICE,
    };
  }
}

export interface FxSeries {
  observations: Observation[] | null;
  provider: string;
  status: DataStatus;
  source: "live" | "peg";
  fetchedAt: number;
  notice?: string;
}

/** Full USD/BHD history (cached once), or null observations when only the peg is available. */
export async function getFxSeries(): Promise<FxSeries> {
  try {
    const r = await cached("fx:range", () => fetchUsdBhdRange("1999-01-01", toIsoDate(new Date())), {
      ttlSeconds: TTL.fx,
    });
    return {
      observations: r.value,
      provider: "Frankfurter v2",
      status: r.fresh ? "delayed" : "stale",
      source: "live",
      fetchedAt: r.fetchedAt,
    };
  } catch {
    return {
      observations: null,
      provider: PEG_PROVIDER,
      status: "delayed",
      source: "peg",
      fetchedAt: Date.now(),
      notice: PEG_NOTICE,
    };
  }
}

/** Rate on or before `date` from an ascending series. Falls back to the peg. */
export function fxAsOf(series: Observation[] | null, date: string, cursor = { i: 0 }): number {
  if (!series || !series.length) return BHD_PER_USD_PEG;
  while (cursor.i + 1 < series.length && series[cursor.i + 1].date <= date) cursor.i++;
  const p = series[cursor.i];
  return p.date <= date ? p.value : series[0].value;
}

export async function fxEnvelope(start?: string, end?: string): Promise<Envelope<Observation, SeriesMeta>> {
  const s = await getFxSeries();
  const today = toIsoDate(new Date());
  if (!s.observations) {
    return {
      status: s.status,
      provider: s.provider,
      seriesId: "USD/BHD",
      updatedAt: new Date().toISOString(),
      observations: [{ date: today, value: BHD_PER_USD_PEG }],
      notice: s.notice,
      meta: { label: "USD/BHD (BHD per 1 USD)", fx: { provider: s.provider, source: "peg", status: s.status } },
    };
  }
  const obs = s.observations.filter((p) => (!start || p.date >= start) && (!end || p.date <= end));
  return {
    status: s.status,
    provider: s.provider,
    seriesId: "USD/BHD",
    updatedAt: new Date(s.fetchedAt).toISOString(),
    observations: obs,
    notice: s.notice,
    meta: {
      label: "USD/BHD (BHD per 1 USD)",
      firstDate: obs[0]?.date,
      lastDate: obs[obs.length - 1]?.date,
      fx: { provider: s.provider, source: "live", status: s.status },
    },
  };
}
