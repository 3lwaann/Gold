import { periodReturns } from "@/lib/analytics";
import { GRAMS_PER_TROY_OUNCE, type Currency, type Unit } from "@/lib/constants";
import { money, pct, shortDate, unitLabel } from "@/lib/format";
import type { DataStatus, Observation } from "@/lib/types";
import { CARD_TITLE } from "@/lib/ui";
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

  return (
    <section className="tint tint-sage flex h-full flex-col p-6" aria-labelledby="perf-title">
      <div className="flex items-center justify-between gap-2">
        <h2 id="perf-title" className={CARD_TITLE}>
          How gold has done
        </h2>
        {(status === "demo" || status === "stale") && <StatusBadge status={status} title={provider ?? undefined} />}
      </div>
      {!history ? (
        <div className="mt-4 space-y-2" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-7 animate-pulse rounded bg-tint" />
          ))}
        </div>
      ) : (
        <table className="num mt-3 w-full text-[15px]">
          <thead>
            <tr className="text-left text-sm text-muted">
              <th className="pb-2 font-normal">Over</th>
              <th className="pb-2 text-right font-normal">Price then (per {unitLabel(unit, true)})</th>
              <th className="pb-2 text-right font-normal">Change</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => {
              const v = r.pct;
              return (
                <tr key={r.key} className="border-t border-hairline">
                  <td className="py-2.5 text-soft" title={r.from ? `From the close on ${shortDate(r.from)}` : undefined}>
                    {r.label}
                  </td>
                  <td className="py-2.5 text-right text-soft">{r.then === null ? "n/a" : money(conv(r.then), currency)}</td>
                  <td className={`py-2.5 text-right font-semibold ${v === null ? "text-muted" : v > 0 ? "text-up" : v < 0 ? "text-down" : "text-ink"}`}>
                    {pct(v, 1)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      {last && (
        <p className="mt-auto pt-4 text-sm text-muted">
          Based on daily closing prices up to {shortDate(last.date)}.
        </p>
      )}
    </section>
  );
}
