import { describe, expect, it } from "vitest";
import { GRAMS_PER_TROY_OUNCE } from "@/lib/constants";
import { bahrainVatRate, calcLot, makePriceLookup, sanitizeLots, summarize, vatIncluded, type Lot } from "@/lib/portfolio";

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
  vat: null,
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

  it("measures profit before VAT and shows the VAT separately", () => {
    // BHD 413.60 paid, of which BHD 37.60 is 10% VAT: BHD 376 before VAT, exactly today's value.
    const c = calcLot(lot({ paid: 413.6, vat: vatIncluded(413.6, 10) }), ctx);
    expect(c.vat).toBeCloseTo(37.6, 9);
    expect(c.cost).toBeCloseTo(376, 9);
    expect(c.pnl).toBeCloseTo(0, 9);
    expect(c.pnlAfterVat).toBeCloseTo(-37.6, 9);
    // The premium over gold value ignores VAT: 376 vs 357.2 on 22 May.
    expect(c.premiumPct).toBeCloseTo((376 / 357.2 - 1) * 100, 9);

    const s = summarize([c]);
    expect(s.paid).toBeCloseTo(413.6, 9);
    expect(s.vat).toBeCloseTo(37.6, 9);
    expect(s.pnlAfterVat).toBeCloseTo(-37.6, 9);
    expect(s.breakEvenPerGram).toBeCloseTo(37.6, 9);
    expect(s.breakEvenAfterVatPerGram).toBeCloseTo(41.36, 9);
    expect(s.breakdown.goldThen).toBeCloseTo(357.2, 9);
    expect(s.breakdown.extra).toBeCloseTo(18.8, 9);
    expect(s.breakdown.vat).toBeCloseTo(37.6, 9);
    expect(s.breakdown.goldChange).toBeCloseTo(18.8, 9);
  });

  it("still counts what you paid when today's price is missing", () => {
    const c = calcLot(lot({ paid: 413.6, vat: 37.6 }), { ...ctx, spotUsdOz: null });
    const s = summarize([c]);
    expect(s.valueNow).toBeNull();
    expect(s.missingCost).toBe(0);
    expect(s.paid).toBeCloseTo(413.6, 9);
    expect(s.vat).toBeCloseTo(37.6, 9);
    expect(s.breakEvenPerGram).toBeCloseTo(37.6, 9);
  });

  it("uses Bahrain's VAT rate for the purchase date", () => {
    expect(bahrainVatRate("2018-12-31")).toBe(0);
    expect(bahrainVatRate("2021-06-01")).toBe(5);
    expect(bahrainVatRate("2026-05-23")).toBe(10);
    expect(vatIncluded(110, 10)).toBeCloseTo(10, 12);
  });

  it("drops VAT that is not below the price paid", () => {
    const [a, b] = sanitizeLots([
      { date: "2026-05-23", weight: 5, karat: 22, paid: 100, vat: 100 },
      { date: "2026-05-24", weight: 5, karat: 22, paid: 100, vat: 9.09 },
    ]);
    expect(a.vat).toBeNull();
    expect(b.vat).toBe(9.09);
  });
});
