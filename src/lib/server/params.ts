import { frequencyForSpan, type Frequency } from "../analytics";
import type { Currency, Unit } from "../constants";
import { toIsoDate } from "./http";
import { parseDateParam } from "./respond";

export interface RangeParams {
  start?: string;
  end?: string;
  freq: Frequency;
  currency: Currency;
  unit: Unit;
}

/** Parse ?start=&end=&freq=&currency=&unit=. Returns an error string on bad input. */
export function parseRangeParams(url: URL): RangeParams | string {
  const start = parseDateParam(url.searchParams.get("start"));
  const end = parseDateParam(url.searchParams.get("end"));
  if (start === "invalid" || end === "invalid") return "start and end must be YYYY-MM-DD";
  if (start && end && start > end) return "start must be on or before end";
  const f = url.searchParams.get("freq");
  if (f && f !== "daily" && f !== "weekly" && f !== "monthly") return "freq must be daily, weekly or monthly";
  const c = url.searchParams.get("currency") ?? "USD";
  if (c !== "USD" && c !== "BHD") return "currency must be USD or BHD";
  const u = url.searchParams.get("unit") ?? "troy_ounce";
  if (u !== "troy_ounce" && u !== "gram") return "unit must be troy_ounce or gram";
  const freq = (f as Frequency | null) ?? frequencyForSpan(start ?? "1950-01-01", end ?? toIsoDate(new Date()));
  return { start, end, freq, currency: c, unit: u };
}
