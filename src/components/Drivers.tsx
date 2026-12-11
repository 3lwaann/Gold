import type { MacroSeriesId } from "@/lib/constants";
import { num, shortDate, signed } from "@/lib/format";
import type { MacroSummaryItem } from "@/lib/types";
import { CARD_TITLE, MORE_LINK } from "@/lib/ui";
import StatusBadge from "./StatusBadge";

const ORDER: MacroSeriesId[] = ["DFII10", "DGS10", "DFF", "CPI_YOY", "DOLLAR"];

const NAME: Partial<Record<MacroSeriesId, string>> = {
  DGS10: "10-year Treasury yield",
  DFII10: "Real interest rate",
  DFF: "Fed interest rate",
  CPI_YOY: "U.S. inflation",
  DOLLAR: "U.S. dollar index",
};

const WHY: Partial<Record<MacroSeriesId, string>> = {
  DGS10: "What U.S. government bonds pay.",
  DFII10: "Bond yield after inflation. Often moves opposite to gold.",
  DFF: "The U.S. central bank's main rate.",
  CPI_YOY: "Prices vs a year ago. Gold is a common inflation hedge.",
  DOLLAR: "A stronger dollar often weighs on gold.",
};

function changeLine(i: MacroSummaryItem) {
  if (i.change === null) return "No change data";
  if (i.changeUnit === "bps") return `${signed(i.change, 0)} bps`;
  if (i.changeUnit === "pp") return `${signed(i.change, 2)} pts`;
  return signed(i.change, 2, "%");
}

/** The five figures that most often move gold, in plain words. */
export default function Drivers({ items }: { items: MacroSummaryItem[] }) {
  const tiles = ORDER.map((id) => items.find((i) => i.id === id)).filter((x): x is MacroSummaryItem => Boolean(x));

  return (
    <section className="card p-6" aria-labelledby="drivers-title">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h2 id="drivers-title" className={CARD_TITLE}>
            What moves gold
          </h2>
          <p className="text-sm text-muted">Latest U.S. figures. 1 bps = 0.01 percentage points.</p>
        </div>
        <a href="#markets" className={MORE_LINK}>
          Compare with gold
        </a>
      </div>
      {!tiles.length ? (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-5" aria-busy="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl bg-[#f1f5f9]" />
          ))}
        </div>
      ) : (
        <div className="mt-5 grid gap-x-6 gap-y-5 sm:grid-cols-2 lg:grid-cols-5">
          {tiles.map((i) => {
            const c = i.change ?? 0;
            const value = i.latest ? (i.kind === "rate" ? `${num(i.latest.value)}%` : num(i.latest.value, 2)) : "n/a";
            return (
              <div key={i.id} className="min-w-0 border-t border-hairline pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6 lg:first:border-l-0 lg:first:pl-0">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="truncate text-[15px] font-medium text-ink" title={`${i.label} (${i.seriesId}, ${i.provider})`}>
                    {NAME[i.id as MacroSeriesId] ?? i.shortLabel}
                  </h3>
                  {(i.status === "demo" || i.status === "stale") && <StatusBadge status={i.status} title={i.notice ?? i.provider} />}
                </div>
                <p className="mt-1 text-[26px] leading-tight font-semibold tracking-tight text-ink">{value}</p>
                <p className="num text-sm text-soft">
                  <span aria-hidden="true">{c > 0 ? "▲ " : c < 0 ? "▼ " : ""}</span>
                  {changeLine(i)}
                  <span className="text-muted">{i.latest ? ` · ${shortDate(i.latest.date)}` : ""}</span>
                </p>
                <p className="mt-2 text-sm leading-snug text-muted">{WHY[i.id as MacroSeriesId]}</p>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
