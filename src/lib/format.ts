import type { Currency, Unit } from "./constants";

const MINUS = "−";

export function money(v: number | null | undefined, currency: Currency, digits?: number): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "n/a";
  const d = digits ?? (currency === "BHD" ? 3 : 2);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: d,
    maximumFractionDigits: d,
  })
    .format(v)
    .replace("-", MINUS);
}

export function signed(v: number, digits = 2, suffix = ""): string {
  const s = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits });
  if (Number(s.replace(/,/g, "")) === 0) return `${s}${suffix}`;
  return `${v > 0 ? "+" : MINUS}${s}${suffix}`;
}

export function signedMoney(v: number | null, currency: Currency): string {
  if (v === null) return "n/a";
  const m = money(Math.abs(v), currency);
  if (Math.abs(v) < 1e-9) return m;
  return `${v > 0 ? "+" : MINUS}${m}`;
}

export function pct(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "n/a";
  return signed(v, digits, "%");
}

export function num(v: number | null | undefined, digits = 2): string {
  if (v === null || v === undefined || !Number.isFinite(v)) return "n/a";
  return v
    .toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })
    .replace("-", MINUS);
}

export function unitLabel(unit: Unit, short = false): string {
  if (short) return unit === "gram" ? "g" : "oz";
  return unit === "gram" ? "gram" : "troy ounce";
}

export function timeAgo(iso: string, now = Date.now()): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "";
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export function shortDate(iso: string): string {
  const d = new Date(iso.length === 10 ? iso + "T00:00:00Z" : iso);
  return d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
}

export function monthYear(iso: string): string {
  const d = new Date(iso.slice(0, 10) + "T00:00:00Z");
  return d.toLocaleDateString("en-US", { year: "numeric", month: "long", timeZone: "UTC" });
}

export function clockTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export type ChangeUnit = "bps" | "pp" | "%";

/** Format a change: basis points, percentage points, or percent. */
export function changeText(v: number | null, unit: ChangeUnit): string {
  if (v === null || !Number.isFinite(v)) return "n/a";
  if (unit === "bps") return `${signed(v, 0)} bps`;
  if (unit === "pp") return `${signed(v, 2)} pp`;
  return signed(v, 1, "%");
}
