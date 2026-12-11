// Pure inventory math for "My gold". Runs in the browser; nothing is sent to the server.

import { GRAMS_PER_TROY_OUNCE, KARATS, type Currency, type Unit } from "./constants";
import type { Observation } from "./types";

export interface Lot {
  id: string;
  /** Purchase date, YYYY-MM-DD. */
  date: string;
  weight: number;
  unit: Unit;
  karat: number;
  /** Total price paid, or null to use the market gold price on that date. */
  paid: number | null;
  paidCurrency: Currency;
  note: string;
}

export interface LotCalc {
  lot: Lot;
  grams: number;
  fineGrams: number;
  /** Gold price (24K, display currency, per gram) on the purchase date. */
  pricePerGramThen: number | null;
  pricePerGramNow: number | null;
  goldChangePct: number | null;
  valueNow: number | null;
  /** Value of the gold content on the purchase date, at market price. */
  marketValueThen: number | null;
  cost: number | null;
  costSource: "paid" | "market" | null;
  /** How much more than the gold value was paid (making charges, premiums). */
  premiumPct: number | null;
  pnl: number | null;
  pnlPct: number | null;
  daysHeld: number;
}

export interface PortfolioContext {
  spotUsdOz: number | null;
  /** BHD per 1 USD. */
  bhdPerUsd: number;
  currency: Currency;
  /** Gold USD/oz close on or before a date, or null when unknown. */
  priceOn: (date: string) => number | null;
  today: string;
}

const fxFactor = (c: Currency, bhdPerUsd: number) => (c === "BHD" ? bhdPerUsd : 1);

export function toGrams(weight: number, unit: Unit): number {
  return unit === "gram" ? weight : weight * GRAMS_PER_TROY_OUNCE;
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000);
}

export function calcLot(lot: Lot, ctx: PortfolioContext): LotCalc {
  const fx = fxFactor(ctx.currency, ctx.bhdPerUsd);
  const grams = toGrams(lot.weight, lot.unit);
  const fineGrams = (grams * lot.karat) / 24;
  const perGram = (usdOz: number | null) => (usdOz === null ? null : (usdOz / GRAMS_PER_TROY_OUNCE) * fx);

  const pricePerGramNow = perGram(ctx.spotUsdOz);
  const pricePerGramThen = perGram(ctx.priceOn(lot.date));
  const valueNow = pricePerGramNow === null ? null : fineGrams * pricePerGramNow;
  const marketValueThen = pricePerGramThen === null ? null : fineGrams * pricePerGramThen;

  let cost: number | null = null;
  let costSource: LotCalc["costSource"] = null;
  if (lot.paid !== null && lot.paid > 0) {
    cost = (lot.paid / fxFactor(lot.paidCurrency, ctx.bhdPerUsd)) * fx;
    costSource = "paid";
  } else if (marketValueThen !== null) {
    cost = marketValueThen;
    costSource = "market";
  }

  const pnl = cost !== null && valueNow !== null ? valueNow - cost : null;
  return {
    lot,
    grams,
    fineGrams,
    pricePerGramThen,
    pricePerGramNow,
    goldChangePct:
      pricePerGramThen && pricePerGramNow !== null ? ((pricePerGramNow - pricePerGramThen) / pricePerGramThen) * 100 : null,
    valueNow,
    marketValueThen,
    cost,
    costSource,
    premiumPct:
      costSource === "paid" && cost !== null && marketValueThen ? ((cost - marketValueThen) / marketValueThen) * 100 : null,
    pnl,
    pnlPct: pnl !== null && cost ? (pnl / cost) * 100 : null,
    daysHeld: Math.max(0, daysBetween(lot.date, ctx.today)),
  };
}

export interface PortfolioSummary {
  count: number;
  grams: number;
  fineGrams: number;
  valueNow: number | null;
  /** Sum over purchases whose cost is known. */
  cost: number;
  pnl: number;
  pnlPct: number | null;
  /** Purchases left out of cost and profit because their cost is unknown. */
  missingCost: number;
  /** 24K gold price per gram (display currency) at which the whole inventory breaks even. */
  breakEvenPerGram: number | null;
}

export function summarize(calcs: LotCalc[]): PortfolioSummary {
  let grams = 0;
  let fineGrams = 0;
  let value = 0;
  let valueKnown = true;
  let cost = 0;
  let pnl = 0;
  let costFine = 0;
  let missingCost = 0;
  for (const c of calcs) {
    grams += c.grams;
    fineGrams += c.fineGrams;
    if (c.valueNow === null) valueKnown = false;
    else value += c.valueNow;
    if (c.cost === null || c.pnl === null) {
      missingCost++;
      continue;
    }
    cost += c.cost;
    pnl += c.pnl;
    costFine += c.fineGrams;
  }
  return {
    count: calcs.length,
    grams,
    fineGrams,
    valueNow: calcs.length && valueKnown ? value : null,
    cost,
    pnl,
    pnlPct: cost > 0 ? (pnl / cost) * 100 : null,
    missingCost,
    breakEvenPerGram: costFine > 0 ? cost / costFine : null,
  };
}

/** As-of lookup on an ascending daily series, accepting a gap of up to `maxGapDays`. */
export function makePriceLookup(series: Observation[] | null, maxGapDays = 7) {
  return (date: string): number | null => {
    if (!series || !series.length) return null;
    let lo = 0;
    let hi = series.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (series[mid].date <= date) {
        found = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    if (found < 0) return null;
    const p = series[found];
    return daysBetween(p.date, date) <= maxGapDays ? p.value : null;
  };
}

/** Validate lots read from storage or an imported file. Drops anything malformed. */
export function sanitizeLots(input: unknown): Lot[] {
  if (!Array.isArray(input)) return [];
  const out: Lot[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const r = raw as Record<string, unknown>;
    const date = typeof r.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.date) ? r.date : null;
    const weight = Number(r.weight);
    const karat = Number(r.karat);
    if (!date || !(weight > 0) || !(KARATS as readonly number[]).includes(karat)) continue;
    const paid = r.paid === null || r.paid === undefined || r.paid === "" ? null : Number(r.paid);
    out.push({
      id: typeof r.id === "string" && r.id ? r.id.slice(0, 40) : `${date}-${out.length}-${Math.round(weight * 1000)}`,
      date,
      weight,
      unit: r.unit === "troy_ounce" ? "troy_ounce" : "gram",
      karat,
      paid: paid !== null && Number.isFinite(paid) && paid > 0 ? paid : null,
      paidCurrency: r.paidCurrency === "USD" ? "USD" : "BHD",
      note: typeof r.note === "string" ? r.note.slice(0, 80) : "",
    });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
