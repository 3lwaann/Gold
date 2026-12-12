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
  /** Total price paid (VAT included), or null to use the market gold price on that date. */
  paid: number | null;
  paidCurrency: Currency;
  /** VAT included in `paid`, in the same currency, or null when none was paid or it is unknown. */
  vat: number | null;
  note: string;
}

/**
 * Bahrain's standard VAT rate on a date: none before 2019, 5% in 2019 to 2021, 10% from 1 January 2022.
 * Investment-grade bullion can be zero-rated, so this is only a suggestion: the receipt decides.
 */
export function bahrainVatRate(date: string): number {
  if (date >= "2022-01-01") return 10;
  if (date >= "2019-01-01") return 5;
  return 0;
}

/** VAT contained in a VAT-inclusive total at `ratePct`. */
export function vatIncluded(total: number, ratePct: number): number {
  return (total * ratePct) / (100 + ratePct);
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
  /** Total paid, VAT included (display currency). */
  paid: number | null;
  vat: number;
  /** Cost before VAT: what profit and loss are measured against. */
  cost: number | null;
  costSource: "paid" | "market" | null;
  /** How much more than the gold value was paid before VAT (making charges, premiums). */
  premiumPct: number | null;
  /** Profit or loss before VAT. */
  pnl: number | null;
  pnlPct: number | null;
  /** Profit or loss counting the VAT paid. */
  pnlAfterVat: number | null;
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

  let paid: number | null = null;
  let vat = 0;
  let cost: number | null = null;
  let costSource: LotCalc["costSource"] = null;
  if (lot.paid !== null && lot.paid > 0) {
    const toDisplay = (v: number) => (v / fxFactor(lot.paidCurrency, ctx.bhdPerUsd)) * fx;
    paid = toDisplay(lot.paid);
    vat = lot.vat !== null && lot.vat > 0 && lot.vat < lot.paid ? toDisplay(lot.vat) : 0;
    cost = paid - vat;
    costSource = "paid";
  } else if (marketValueThen !== null) {
    paid = marketValueThen;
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
    paid,
    vat,
    cost,
    costSource,
    premiumPct:
      costSource === "paid" && cost !== null && marketValueThen ? ((cost - marketValueThen) / marketValueThen) * 100 : null,
    pnl,
    pnlPct: pnl !== null && cost ? (pnl / cost) * 100 : null,
    pnlAfterVat: paid !== null && valueNow !== null ? valueNow - paid : null,
    daysHeld: Math.max(0, daysBetween(lot.date, ctx.today)),
  };
}

export interface PortfolioSummary {
  count: number;
  grams: number;
  fineGrams: number;
  valueNow: number | null;
  /** Cost before VAT, over purchases whose cost is known. */
  cost: number;
  vat: number;
  /** Cost plus VAT: the money that actually left your pocket. */
  paid: number;
  /** Profit or loss before VAT. */
  pnl: number;
  pnlPct: number | null;
  pnlAfterVat: number;
  pnlAfterVatPct: number | null;
  /** Purchases left out of cost and profit because their cost is unknown. */
  missingCost: number;
  /** 24K gold price per gram (display currency) at which the inventory breaks even, before VAT. */
  breakEvenPerGram: number | null;
  /** The same, counting VAT. */
  breakEvenAfterVatPerGram: number | null;
  /**
   * Where the money went, over purchases with a price paid and a known market price that day:
   * the gold content's value then, the extra paid above it before VAT (making charges, premiums),
   * the VAT, and how much the gold content has changed in value since.
   */
  breakdown: { count: number; goldThen: number; extra: number; vat: number; goldChange: number | null };
}

export function summarize(calcs: LotCalc[]): PortfolioSummary {
  let grams = 0;
  let fineGrams = 0;
  let value = 0;
  let valueKnown = true;
  let cost = 0;
  let vat = 0;
  let pnl = 0;
  let costFine = 0;
  let pnlCost = 0;
  let pnlVat = 0;
  let missingCost = 0;
  const b = { count: 0, goldThen: 0, extra: 0, vat: 0, goldChange: 0 as number | null };
  for (const c of calcs) {
    grams += c.grams;
    fineGrams += c.fineGrams;
    if (c.valueNow === null) valueKnown = false;
    else value += c.valueNow;
    if (c.costSource === "paid" && c.cost !== null && c.marketValueThen !== null) {
      b.count++;
      b.goldThen += c.marketValueThen;
      b.extra += c.cost - c.marketValueThen;
      b.vat += c.vat;
      b.goldChange = b.goldChange === null || c.valueNow === null ? null : b.goldChange + (c.valueNow - c.marketValueThen);
    }
    if (c.cost === null) {
      missingCost++;
      continue;
    }
    // What you paid and the break-even do not need today's price.
    cost += c.cost;
    vat += c.vat;
    costFine += c.fineGrams;
    if (c.pnl !== null) {
      pnl += c.pnl;
      pnlCost += c.cost;
      pnlVat += c.vat;
    }
  }
  const paid = cost + vat;
  const pnlAfterVat = pnl - pnlVat;
  return {
    count: calcs.length,
    grams,
    fineGrams,
    valueNow: calcs.length && valueKnown ? value : null,
    cost,
    vat,
    paid,
    pnl,
    pnlPct: pnlCost > 0 ? (pnl / pnlCost) * 100 : null,
    pnlAfterVat,
    pnlAfterVatPct: pnlCost + pnlVat > 0 ? (pnlAfterVat / (pnlCost + pnlVat)) * 100 : null,
    missingCost,
    breakEvenPerGram: costFine > 0 ? cost / costFine : null,
    breakEvenAfterVatPerGram: costFine > 0 ? paid / costFine : null,
    breakdown: { ...b, goldChange: b.count ? b.goldChange : null },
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
    const paidRaw = r.paid === null || r.paid === undefined || r.paid === "" ? null : Number(r.paid);
    const paid = paidRaw !== null && Number.isFinite(paidRaw) && paidRaw > 0 ? paidRaw : null;
    const vatRaw = r.vat === null || r.vat === undefined || r.vat === "" ? null : Number(r.vat);
    const vat = paid !== null && vatRaw !== null && Number.isFinite(vatRaw) && vatRaw > 0 && vatRaw < paid ? vatRaw : null;
    out.push({
      id: typeof r.id === "string" && r.id ? r.id.slice(0, 40) : `${date}-${out.length}-${Math.round(weight * 1000)}`,
      date,
      weight,
      unit: r.unit === "troy_ounce" ? "troy_ounce" : "gram",
      karat,
      paid,
      paidCurrency: r.paidCurrency === "USD" ? "USD" : "BHD",
      vat,
      note: typeof r.note === "string" ? r.note.slice(0, 80) : "",
    });
  }
  return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
