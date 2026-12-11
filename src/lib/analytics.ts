// Pure math helpers shared by the server and the browser.
import type { Observation } from "./types";

export type Frequency = "daily" | "weekly" | "monthly";

/** Pearson correlation coefficient. Returns null when undefined (n < 3 or zero variance). */
export function pearson(xs: number[], ys: number[]): number | null {
  const n = Math.min(xs.length, ys.length);
  if (n < 3) return null;
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < n; i++) {
    sx += xs[i];
    sy += ys[i];
  }
  const mx = sx / n;
  const my = sy / n;
  let cov = 0;
  let vx = 0;
  let vy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx;
    const dy = ys[i] - my;
    cov += dx * dy;
    vx += dx * dx;
    vy += dy * dy;
  }
  if (vx === 0 || vy === 0) return null;
  const r = cov / Math.sqrt(vx * vy);
  return Math.max(-1, Math.min(1, r));
}

function daysBetween(a: string, b: string): number {
  return (Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86_400_000;
}

export interface AlignedPoint {
  date: string;
  a: number;
  b: number;
}

/**
 * As-of join. For every point of the sparser series, take the latest value of the
 * other series on or before that date, if it is no older than `toleranceDays`.
 * Both inputs must be sorted ascending by date.
 */
export function alignAsOf(
  a: Observation[],
  b: Observation[],
  toleranceDays?: number,
): AlignedPoint[] {
  if (!a.length || !b.length) return [];
  const aSparser = a.length <= b.length;
  const base = aSparser ? a : b;
  const other = aSparser ? b : a;
  if (toleranceDays === undefined && medianGapDays(base) > 20) return alignMonthly(a, b);
  const tol = toleranceDays ?? 5;
  const out: AlignedPoint[] = [];
  let j = 0;
  for (const p of base) {
    while (j + 1 < other.length && other[j + 1].date <= p.date) j++;
    const q = other[j];
    if (!q || q.date > p.date) continue;
    if (daysBetween(q.date, p.date) > tol) continue;
    out.push(aSparser ? { date: p.date, a: p.value, b: q.value } : { date: p.date, a: q.value, b: p.value });
  }
  return out;
}

/**
 * Monthly join: last value of each calendar month on both sides, matched by YYYY-MM.
 * Used when either series is monthly (for example CPI), so a month's macro reading is
 * paired with that same month's closing gold price.
 */
export function alignMonthly(a: Observation[], b: Observation[]): AlignedPoint[] {
  const mb = new Map<string, number>();
  for (const p of resample(b, "monthly")) mb.set(p.date.slice(0, 7), p.value);
  const out: AlignedPoint[] = [];
  for (const p of resample(a, "monthly")) {
    const v = mb.get(p.date.slice(0, 7));
    if (v !== undefined) out.push({ date: p.date.slice(0, 7) + "-01", a: p.value, b: v });
  }
  return out;
}

export function medianGapDays(series: Observation[]): number {
  if (series.length < 2) return 1;
  const gaps: number[] = [];
  for (let i = 1; i < series.length; i++) gaps.push(daysBetween(series[i - 1].date, series[i].date));
  gaps.sort((x, y) => x - y);
  return gaps[Math.floor(gaps.length / 2)];
}

/** Keep the last observation of each ISO week or calendar month. Daily input passes through. */
export function resample(series: Observation[], freq: Frequency): Observation[] {
  if (freq === "daily" || series.length === 0) return series;
  const keyOf = freq === "monthly" ? (d: string) => d.slice(0, 7) : isoWeekKey;
  const out: Observation[] = [];
  for (const p of series) {
    const k = keyOf(p.date);
    if (out.length && keyOf(out[out.length - 1].date) === k) out[out.length - 1] = p;
    else out.push(p);
  }
  return out;
}

export function isoWeekKey(date: string): string {
  const d = new Date(date + "T00:00:00Z");
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

/** Rebase so the first value equals 100. Undefined (null) if the first value is not positive. */
export function normalize(series: Observation[]): Observation[] | null {
  if (!series.length) return [];
  const base = series[0].value;
  if (!(base > 0)) return null;
  return series.map((p) => ({ date: p.date, value: (p.value / base) * 100 }));
}

/** True when every value is strictly positive, so a Base = 100 index is meaningful. */
export function allPositive(series: Observation[]): boolean {
  return series.every((p) => p.value > 0);
}

/**
 * Period-over-period changes for an aligned pair. Price-like series ("index") use log
 * returns; rate series use first differences in percentage points.
 */
export function changes(
  pts: AlignedPoint[],
  kindA: "rate" | "index",
  kindB: "rate" | "index",
): { xs: number[]; ys: number[] } {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let i = 1; i < pts.length; i++) {
    const da = kindA === "index" ? safeLogRet(pts[i - 1].a, pts[i].a) : pts[i].a - pts[i - 1].a;
    const db = kindB === "index" ? safeLogRet(pts[i - 1].b, pts[i].b) : pts[i].b - pts[i - 1].b;
    if (da === null || db === null) continue;
    xs.push(da);
    ys.push(db);
  }
  return { xs, ys };
}

function safeLogRet(prev: number, next: number): number | null {
  if (!(prev > 0) || !(next > 0)) return null;
  return Math.log(next / prev);
}

/** Year-over-year percent change of a monthly index: ((x[t] - x[t-12]) / x[t-12]) * 100. */
export function yoyPercent(monthly: Observation[]): Observation[] {
  const byMonth = new Map<string, number>();
  for (const p of monthly) byMonth.set(p.date.slice(0, 7), p.value);
  const out: Observation[] = [];
  for (const p of monthly) {
    const [y, m] = p.date.slice(0, 7).split("-").map(Number);
    const prevKey = `${y - 1}-${String(m).padStart(2, "0")}`;
    const prev = byMonth.get(prevKey);
    if (prev === undefined || prev === 0) continue;
    out.push({ date: p.date, value: ((p.value - prev) / prev) * 100 });
  }
  return out;
}

/** Daily change of a percent-valued series in basis points: (latest - prev) * 100. */
export function bpsChange(latest: number, prev: number): number {
  return Math.round((latest - prev) * 100 * 100) / 100;
}

export function describeStrength(r: number): string {
  const a = Math.abs(r);
  const strength =
    a < 0.2 ? "very weak" : a < 0.4 ? "weak" : a < 0.6 ? "moderate" : a < 0.8 ? "strong" : "very strong";
  if (a < 0.2) return strength;
  return `${strength} ${r > 0 ? "positive" : "negative"}`;
}

export function sliceRange(series: Observation[], start?: string, end?: string): Observation[] {
  return series.filter((p) => (!start || p.date >= start) && (!end || p.date <= end));
}

/** Pick a sampling frequency that keeps a chart readable for the requested span. */
export function frequencyForSpan(start: string, end: string): Frequency {
  const days = daysBetween(start, end);
  if (days <= 400) return "daily";
  if (days <= 365 * 12) return "weekly";
  return "monthly";
}

/** Shift an ISO date by whole months, clamping the day to the target month's length. */
export function shiftMonths(iso: string, months: number): string {
  const [y, m, d] = iso.split("-").map(Number);
  const total = y * 12 + (m - 1) + months;
  const ty = Math.floor(total / 12);
  const tm = total - ty * 12;
  const last = new Date(Date.UTC(ty, tm + 1, 0)).getUTCDate();
  return new Date(Date.UTC(ty, tm, Math.min(d, last))).toISOString().slice(0, 10);
}

export interface PeriodReturn {
  key: string;
  label: string;
  /** Date of the close used as the starting point. */
  from: string | null;
  then: number | null;
  pct: number | null;
}

/**
 * Returns over standard look-back periods, measured on one daily close series so the
 * start and end prices always come from the same source. Starting points are as-of:
 * the last close on or before the target date, within `maxGapDays`.
 */
export function periodReturns(series: Observation[], maxGapDays = 7): PeriodReturn[] {
  if (series.length < 2) return [];
  const last = series[series.length - 1];
  const day = (iso: string, n: number) => new Date(Date.parse(iso + "T00:00:00Z") + n * 86_400_000).toISOString().slice(0, 10);
  const targets: [string, string, string][] = [
    ["1W", "1 week", day(last.date, -7)],
    ["1M", "1 month", shiftMonths(last.date, -1)],
    ["3M", "3 months", shiftMonths(last.date, -3)],
    ["6M", "6 months", shiftMonths(last.date, -6)],
    ["YTD", "Year to date", `${Number(last.date.slice(0, 4)) - 1}-12-31`],
    ["1Y", "1 year", shiftMonths(last.date, -12)],
  ];
  return targets.map(([key, label, target]) => {
    let lo = 0;
    let hi = series.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (series[mid].date <= target) {
        found = mid;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    const p = found >= 0 ? series[found] : null;
    const gap = p ? (Date.parse(target) - Date.parse(p.date)) / 86_400_000 : Infinity;
    if (!p || gap > maxGapDays || p.value <= 0) return { key, label, from: null, then: null, pct: null };
    return { key, label, from: p.date, then: p.value, pct: ((last.value - p.value) / p.value) * 100 };
  });
}
