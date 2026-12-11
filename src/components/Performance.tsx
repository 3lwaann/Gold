import { periodReturns } from "@/lib/analytics";
import { GRAMS_PER_TROY_OUNCE, type Currency, type Unit } from "@/lib/constants";
import { money, pct, shortDate, unitLabel } from "@/lib/format";
import type { DataStatus, Observation } from "@/lib/types";
import StatusBadge from "./StatusBadge";

/** Gold returns over standard periods, from one daily close series. */
export default function Performance({
  history,
  status,
  provider,
  bhdPerUsd,
  currency,
  unit,
}: {
  /** Daily closes in USD per troy ounce. */
  history: Observation[] | null;
  status: DataStatus | null;
  provider: string | null;
  bhdPerUsd: number;
  currency: Currency;
  unit: Unit;
}) {
  const rows = history ? periodReturns(history) : [];
  const last = history?.length ? history[history.length - 1] : null;
  const conv = (usdOz: number) => usdOz * (currency === "BHD" ? bhdPerUsd : 1) * (unit === "gram" ? 1 / GRAMS_PER_TROY_OUNCE : 1);
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.pct ?? 0)));

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="perf-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="perf-title" className="text-base font-semibold text-ink">
          Gold performance
        </h2>
        {status && <StatusBadge status={status} title={provider ?? undefined} />}
      </div>
      {!history ? (
        <div className="mt-3 space-y-2" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-6 animate-pulse rounded bg-[#eef2f7]" />
          ))}
        </div>
      ) : (
        <table className="num mt-3 w-full text-sm">
          <thead>
            <tr className="text-left text-xs text-muted">
              <th className="pb-1.5 font-normal">Period</th>
              <th className="pb-1.5 text-right font-normal">Price then (per {unitLabel(unit, true)})</th>
              <th className="pb-1.5 text-right font-normal">Change</th>
              <th className="w-[28%] pb-1.5">
                <span className="sr-only">Bar</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const v = r.pct;
              const w = v === null ? 0 : (Math.abs(v) / max) * 100;
              return (
                <tr key={r.key} className="border-t border-hairline">
                  <td className="py-1.5 text-ink" title={r.from ? `From the close on ${shortDate(r.from)}` : undefined}>
                    {r.label}
                  </td>
                  <td className="py-1.5 text-right text-muted">{r.then === null ? "n/a" : money(conv(r.then), currency)}</td>
                  <td className={`py-1.5 text-right font-medium ${v === null ? "text-muted" : v > 0 ? "text-up" : v < 0 ? "text-down" : "text-ink"}`}>
                    {pct(v, 1)}
                  </td>
                  <td className="py-1.5 pl-3" aria-hidden="true">
                    <div className="h-1.5 rounded-full bg-[#eef2f7]">
                      <div className={`h-1.5 rounded-full ${v !== null && v < 0 ? "bg-[#ef4444]" : "bg-[#d97706]"}`} style={{ width: `${w}%` }} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {last && (
        <p className="mt-3 text-[11px] text-muted">
          Daily closes to {shortDate(last.date)}
          {status === "demo" ? ". Simulated sample data." : "."}
        </p>
      )}
    </section>
  );
}
