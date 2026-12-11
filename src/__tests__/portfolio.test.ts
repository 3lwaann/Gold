import { describe, expect, it } from "vitest";
import { GRAMS_PER_TROY_OUNCE } from "@/lib/constants";
import { calcLot, makePriceLookup, sanitizeLots, summarize, type Lot } from "@/lib/portfolio";

const OZ = GRAMS_PER_TROY_OUNCE;
// Gold at 3110.34768 USD/oz = 100 USD/g, so BHD 37.6/g at the peg.
const history = [
  { date: "2026-05-21", value: 3110.34768 * 0.9 },
  { date: "2026-05-22", value: 3110.34768 * 0.95 },
];
const ctx = {
  spotUsdOz: 3110.34768,
  bhdPerUsd: 0.376,
  currency: "BHD" as const,
  priceOn: makePriceLookup(history),
  today: "2026-12-12",
};

const lot = (p: Partial<Lot>): Lot => ({
  id: "x",
  date: "2026-05-23",
  weight: 10,
  unit: "gram",
  karat: 24,
  paid: null,
  paidCurrency: "BHD",
  note: "",
  ...p,
});

describe("portfolio", () => {
  it("values a 24K purchase at the market price on its date when no price is entered", () => {
    const c = calcLot(lot({}), ctx);
    // 23 May is a Saturday: the as-of lookup uses Friday 22 May (95 USD/g).
    expect(c.pricePerGramThen).toBeCloseTo(95 * 0.376, 9);
    expect(c.pricePerGramNow).toBeCloseTo(37.6, 9);
    expect(c.costSource).toBe("market");
    expect(c.cost).toBeCloseTo(10 * 95 * 0.376, 9);
    expect(c.valueNow).toBeCloseTo(376, 9);
    expect(c.pnl).toBeCloseTo(376 - 357.2, 9);
    expect(c.goldChangePct).toBeCloseTo((100 / 95 - 1) * 100, 9);
    expect(c.daysHeld).toBe(203);
  });

  it("uses the price paid, applies karat purity and shows the premium over gold value", () => {
    const c = calcLot(lot({ karat: 21, weight: 20, paid: 700, paidCurrency: "BHD" }), ctx);
    expect(c.fineGrams).toBeCloseTo(17.5, 12);
    expect(c.cost).toBe(700);
    expect(c.valueNow).toBeCloseTo(17.5 * 37.6, 9);
    expect(c.premiumPct).toBeCloseTo((700 / (17.5 * 95 * 0.376) - 1) * 100, 9);
  });

  it("converts USD prices paid and troy-ounce weights", () => {
    const c = calcLot(lot({ weight: 1, unit: "troy_ounce", paid: 3000, paidCurrency: "USD" }), ctx);
    expect(c.grams).toBeCloseTo(OZ, 12);
    expect(c.cost).toBeCloseTo(3000 * 0.376, 9);
  });

  it("leaves cost unknown when there is no price and no history", () => {
    const c = calcLot(lot({ date: "2020-01-01" }), ctx);
    expect(c.cost).toBeNull();
    expect(c.pnl).toBeNull();
  });

  it("sums totals and computes the break-even 24K price", () => {
    const calcs = [calcLot(lot({ paid: 300 }), ctx), calcLot(lot({ id: "y", paid: 400 }), ctx), calcLot(lot({ id: "z", date: "2019-01-01" }), ctx)];
    const s = summarize(calcs);
    expect(s.count).toBe(3);
    expect(s.cost).toBe(700);
    expect(s.missingCost).toBe(1);
    expect(s.breakEvenPerGram).toBeCloseTo(35, 9);
    expect(s.pnl).toBeCloseTo(2 * 376 - 700, 9);
  });

  it("drops malformed imported rows", () => {
    const lots = sanitizeLots([
      { date: "2026-05-23", weight: 5, karat: 22, paid: "", paidCurrency: "BHD" },
      { date: "bad", weight: 5, karat: 22 },
      { date: "2026-05-23", weight: -1, karat: 22 },
      { date: "2026-05-23", weight: 1, karat: 23 },
    ]);
    expect(lots).toHaveLength(1);
    expect(lots[0].paid).toBeNull();
  });
});
