// Rule-based narrative built only from the numbers on the page. No model, no guessing.

import type { Frequency } from "./analytics";
import { describeStrength } from "./analytics";
import type { Currency, MacroSeriesId, Unit } from "./constants";
import { changeText, money, monthYear, num, pct, shortDate, signed, type ChangeUnit } from "./format";
import type { DataStatus, GoldQuote, MacroSummaryItem, PriceBlock } from "./types";

export interface ComparisonAnalysis {
  compareId: MacroSeriesId;
  compareLabel: string;
  windowLabel: string;
  start: string;
  end: string;
  freq: Frequency;
  n: number;
  rLevels: number | null;
  nChanges: number;
  rChanges: number | null;
  goldChangePct: number | null;
  compChange: number | null;
  compChangeUnit: ChangeUnit;
  goldStatus: DataStatus;
  compStatus: DataStatus;
  goldProvider: string;
  compProvider: string;
}

export interface StoryInput {
  quote: GoldQuote | null;
  price: PriceBlock | null;
  spotStatus: DataStatus | null;
  currency: Currency;
  unit: Unit;
  macro: MacroSummaryItem[];
  analysis: ComparisonAnalysis | null;
}

export interface Story {
  headline: string;
  paragraphs: string[];
  usesDemo: boolean;
}

const find = (m: MacroSummaryItem[], id: string) => m.find((i) => i.id === id && i.latest);

function bps(v: number | null) {
  return v === null ? "" : `${signed(v, 0)} bps`;
}

export function buildStory(input: StoryInput): Story | null {
  const { quote, price, macro, analysis, currency, unit } = input;
  if (!quote || !price) return null;

  const usesDemo =
    input.spotStatus === "demo" ||
    macro.some((m) => m.status === "demo") ||
    analysis?.goldStatus === "demo" ||
    analysis?.compStatus === "demo";

  const goldPct = quote.change24hPct;
  const dir = goldPct === null ? "flat" : goldPct > 0.1 ? "up" : goldPct < -0.1 ? "down" : "flat";
  const per = unit === "gram" ? "per gram" : "per ounce";
  const paragraphs: string[] = [];

  // 1. Price
  const move =
    goldPct === null
      ? ""
      : dir === "flat"
        ? `, little changed (${pct(goldPct)}) from the prior close`
        : `, ${dir} ${pct(Math.abs(goldPct)).replace("+", "")} (${money(price.change24h, currency)}) from the prior close`;
  const closed = quote.marketStatus === "closed" ? " Markets are closed, so this is the last traded level." : "";
  paragraphs.push(`Gold is at ${money(price.price, currency)} ${per}${move}.${closed}`);

  // 2. Rates and the dollar, with a check against the usual inverse links
  const real = find(macro, "DFII10");
  const nominal = find(macro, "DGS10");
  const dollar = find(macro, "DOLLAR");
  const drivers: string[] = [];
  const rateBits: string[] = [];
  if (nominal?.latest) rateBits.push(`the 10-year Treasury yield is ${num(nominal.latest.value)}% (${bps(nominal.change)})`);
  if (real?.latest) rateBits.push(`the 10-year real yield is ${num(real.latest.value)}% (${bps(real.change)})`);
  if (rateBits.length) {
    const asOf = real?.latest?.date ?? nominal?.latest?.date;
    let s = `In bonds, ${rateBits.join(" and ")}${asOf ? ` as of ${shortDate(asOf)}` : ""}.`;
    if (real?.change != null && Math.abs(real.change) >= 2 && dir !== "flat") {
      const realDown = real.change < 0;
      const fits = (realDown && dir === "up") || (!realDown && dir === "down");
      s += fits
        ? " That fits the usual pattern: lower real yields reduce the cost of holding gold, which pays no interest."
        : " That runs against the usual inverse link between real yields and gold.";
      if (fits) drivers.push(realDown ? "real yields slip" : "real yields climb");
    }
    paragraphs.push(s);
  }
  if (dollar?.latest && dollar.change !== null) {
    const name = dollar.shortLabel.replace("Dollar ", "dollar index ");
    let s = `The ${name} moved ${pct(dollar.change)} on its latest print.`;
    if (Math.abs(dollar.change) >= 0.15 && dir !== "flat") {
      const fits = (dollar.change < 0 && dir === "up") || (dollar.change > 0 && dir === "down");
      s += fits
        ? " A weaker dollar usually supports gold, and a stronger one weighs on it."
        : " Gold and the dollar moved the same way, which is less common.";
      if (fits) drivers.push(dollar.change < 0 ? "the dollar softens" : "the dollar firms");
    }
    paragraphs.push(s);
  }

  // 3. Inflation and policy
  const cpi = find(macro, "CPI_YOY");
  const ff = find(macro, "DFF") ?? find(macro, "FEDFUNDS");
  const policyBits: string[] = [];
  if (cpi?.latest) {
    const now1 = Math.round(cpi.latest.value * 10);
    const prev1 = cpi.previous ? Math.round(cpi.previous.value * 10) : null;
    const prev =
      prev1 === null
        ? ""
        : prev1 === now1
          ? ", about the same as the month before"
          : `, ${now1 > prev1 ? "up" : "down"} from ${num(cpi.previous!.value, 1)}%`;
    policyBits.push(`U.S. CPI inflation was ${num(cpi.latest.value, 1)}% year over year in ${monthYear(cpi.latest.date)}${prev}`);
  }
  if (ff?.latest) policyBits.push(`the effective fed funds rate is ${num(ff.latest.value)}%`);
  if (policyBits.length) {
    let s = policyBits.join(", and ") + ".";
    if (cpi?.latest && ff?.latest) {
      const realPolicy = ff.latest.value - cpi.latest.value;
      s +=
        Math.abs(realPolicy) < 0.25
          ? " That puts the policy rate roughly in line with inflation."
          : ` That puts the policy rate about ${num(Math.abs(realPolicy), 1)} points ${realPolicy >= 0 ? "above" : "below"} inflation.`;
    }
    paragraphs.push(s.charAt(0).toUpperCase() + s.slice(1));
  }

  // 4. The research window
  if (analysis && analysis.goldChangePct !== null) {
    let s = `Over the selected ${analysis.windowLabel} window, gold ${analysis.goldChangePct >= 0 ? "rose" : "fell"} ${num(Math.abs(analysis.goldChangePct), 1)}%`;
    if (analysis.compChange !== null) {
      const c = changeText(analysis.compChange, analysis.compChangeUnit);
      s += ` while ${analysis.compareLabel} changed ${c}`;
    }
    s += ".";
    if (analysis.rChanges !== null) {
      s += ` Their ${analysis.freq} changes show a ${describeStrength(analysis.rChanges)} correlation (r = ${num(analysis.rChanges)}, n = ${analysis.nChanges}).`;
    }
    paragraphs.push(s);
  }

  let headline: string;
  if (goldPct === null) headline = `Gold at ${money(price.price, currency)}`;
  else if (dir === "flat") headline = `Gold steady near ${money(price.price, currency, 0)}`;
  else headline = `Gold ${dir} ${pct(Math.abs(goldPct)).replace("+", "")}${drivers.length ? ` as ${drivers[0]}` : ""}`;

  return { headline, paragraphs, usesDemo };
}
