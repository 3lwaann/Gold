// FRED observations API: https://api.stlouisfed.org/fred/series/observations

import type { Observation } from "../../types";
import { env } from "../env";
import { fetchJson, num, UpstreamError } from "../http";

const BASE = "https://api.stlouisfed.org/fred/series/observations";

interface FredResponse {
  observations?: { date: string; value: string }[];
  error_message?: string;
}

export interface ParsedSeries {
  observations: Observation[];
  missingDropped: number;
}

/** FRED marks missing points as "."; drop them (never coerce to 0) and count them. */
export function parseFredObservations(json: FredResponse): ParsedSeries {
  if (!json || !Array.isArray(json.observations)) {
    throw new UpstreamError(`FRED: unexpected response${json?.error_message ? ` (${json.error_message})` : ""}`);
  }
  let missing = 0;
  const out: Observation[] = [];
  for (const o of json.observations) {
    const v = num(o.value);
    if (v === null || o.value === ".") {
      missing++;
      continue;
    }
    out.push({ date: o.date, value: v });
  }
  out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return { observations: out, missingDropped: missing };
}

export async function fetchFredSeries(
  seriesId: string,
  observationStart: string,
  observationEnd?: string,
): Promise<ParsedSeries> {
  const key = env.FRED_API_KEY;
  if (!key) throw new UpstreamError("FRED_API_KEY is not set");
  const params = new URLSearchParams({
    series_id: seriesId,
    api_key: key,
    file_type: "json",
    observation_start: observationStart,
    sort_order: "asc",
  });
  if (observationEnd) params.set("observation_end", observationEnd);
  const json = await fetchJson<FredResponse>(`${BASE}?${params}`, { label: `FRED ${seriesId}`, timeoutMs: 15_000 });
  return parseFredObservations(json);
}

/** Date that is `months` calendar months before `iso` (YYYY-MM-DD), clamped to the 1st. */
export function monthsBefore(iso: string, months: number): string {
  const d = new Date(iso.slice(0, 7) + "-01T00:00:00Z");
  d.setUTCMonth(d.getUTCMonth() - months);
  return d.toISOString().slice(0, 10);
}
