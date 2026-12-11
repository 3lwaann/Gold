// Frankfurter FX API (no key). v2 lists BHD; v1 (ECB-only) does not.
//   Latest:  GET https://api.frankfurter.dev/v2/rate/USD/BHD
//   Range:   GET https://api.frankfurter.dev/v2/rates?base=USD&quotes=BHD&from=YYYY-MM-DD&to=YYYY-MM-DD
//   Legacy:  GET https://api.frankfurter.app/latest?from=USD&to=BHD

import { BHD_SANITY_BAND } from "../../constants";
import type { Observation } from "../../types";
import { fetchJson, num, UpstreamError } from "../http";

const V2 = "https://api.frankfurter.dev/v2";
const V1 = "https://api.frankfurter.app";
const DATE_RE = /^\d{4}-\d{2}-\d{2}/;

type Json = Record<string, unknown>;

/**
 * Extract (date, BHD rate) pairs from any of the response shapes Frankfurter has used:
 *  - { date, rates: { BHD: n } }                    (v1 latest)
 *  - { rates: { "YYYY-MM-DD": { BHD: n }, ... } }   (v1 time series)
 *  - { date, base, quote, rate }                    (v2 single rate)
 *  - [ { date, base, quote, rate }, ... ]           (v2 rates list)
 */
export function parseFrankfurter(json: unknown, quote = "BHD"): Observation[] {
  const out: Observation[] = [];
  const pushRow = (row: Json) => {
    const date = typeof row.date === "string" ? row.date.slice(0, 10) : undefined;
    const q = typeof row.quote === "string" ? row.quote.toUpperCase() : undefined;
    const rate = num(row.rate);
    if (date && DATE_RE.test(date) && rate !== null && (!q || q === quote)) out.push({ date, value: rate });
  };

  const visit = (node: unknown) => {
    if (Array.isArray(node)) {
      node.forEach((n) => n && typeof n === "object" && visit(n));
      return;
    }
    if (!node || typeof node !== "object") return;
    const o = node as Json;
    if ("rate" in o) return pushRow(o);
    if (Array.isArray(o.data)) return visit(o.data);
    if (Array.isArray(o.rates)) return visit(o.rates);
    if (o.rates && typeof o.rates === "object") {
      const rates = o.rates as Json;
      const direct = num(rates[quote]);
      if (direct !== null && typeof o.date === "string") {
        out.push({ date: o.date.slice(0, 10), value: direct });
        return;
      }
      for (const [k, v] of Object.entries(rates)) {
        if (DATE_RE.test(k) && v && typeof v === "object") {
          const r = num((v as Json)[quote]);
          if (r !== null) out.push({ date: k.slice(0, 10), value: r });
        }
      }
    }
  };
  visit(json);

  const byDate = new Map<string, Observation>();
  for (const p of out) byDate.set(p.date, p);
  return [...byDate.values()].sort((a, b) => (a.date < b.date ? -1 : 1));
}

function sane(obs: Observation[]): Observation[] {
  const [lo, hi] = BHD_SANITY_BAND;
  return obs.filter((p) => p.value >= lo && p.value <= hi);
}

export async function fetchUsdBhdLatest(): Promise<{ obs: Observation; endpoint: string }> {
  const attempts: [string, string][] = [
    [`${V2}/rate/USD/BHD`, "Frankfurter v2"],
    [`${V2}/rates?base=USD&quotes=BHD`, "Frankfurter v2"],
    [`${V1}/latest?from=USD&to=BHD`, "Frankfurter v1"],
  ];
  const errors: string[] = [];
  for (const [url, label] of attempts) {
    try {
      const parsed = parseFrankfurter(await fetchJson(url, { label }));
      const ok = sane(parsed);
      if (ok.length) return { obs: ok[ok.length - 1], endpoint: label };
      errors.push(`${label}: no usable BHD rate`);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  throw new UpstreamError(errors.join("; "));
}

export async function fetchUsdBhdRange(from: string, to: string): Promise<Observation[]> {
  const url = `${V2}/rates?base=USD&quotes=BHD&from=${from}&to=${to}`;
  const parsed = sane(parseFrankfurter(await fetchJson(url, { label: "Frankfurter v2 range", timeoutMs: 15_000 })));
  if (!parsed.length) throw new UpstreamError("Frankfurter v2 range: no usable BHD rates");
  return parsed;
}
