import { GRAMS_PER_TROY_OUNCE, type Currency, type Unit } from "./constants";

/** Convert a USD-per-troy-ounce amount into the requested currency and unit. */
export function convertUsdOz(usdPerOz: number, bhdPerUsd: number, currency: Currency, unit: Unit): number {
  const inCurrency = currency === "BHD" ? usdPerOz * bhdPerUsd : usdPerOz;
  return unit === "gram" ? inCurrency / GRAMS_PER_TROY_OUNCE : inCurrency;
}

export function convertNullable(
  v: number | null,
  bhdPerUsd: number,
  currency: Currency,
  unit: Unit,
): number | null {
  return v === null ? null : convertUsdOz(v, bhdPerUsd, currency, unit);
}
