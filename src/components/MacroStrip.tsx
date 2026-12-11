"use client";

import { shortDate, num, signed } from "@/lib/format";
import type { Envelope, FxInfo, MacroSummaryItem } from "@/lib/types";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import Segmented from "./Segmented";
import Sparkline from "./Sparkline";
import StatusBadge, { PegBadge } from "./StatusBadge";

function changeText(i: MacroSummaryItem): string {
  if (i.change === null) return "n/a";
  if (i.changeUnit === "bps") return `${signed(i.change, 0)} bps`;
  if (i.changeUnit === "pp") return `${signed(i.change, 2)} pp`;
  return signed(i.change, 2, "%");
}

function Tile({ item }: { item: MacroSummaryItem }) {
  const c = item.change ?? 0;
  const value = item.latest ? (item.kind === "rate" ? `${num(item.latest.value)}%` : num(item.latest.value, 2)) : "n/a";
  return (
    <div className="card flex min-w-0 flex-col p-4">
      <h3 className="truncate text-xs font-medium text-muted" title={item.label}>
        {item.shortLabel}
      </h3>
      <p className="num mt-1.5 text-2xl font-semibold tracking-tight text-ink">{value}</p>
      <p className="num mt-0.5 text-xs whitespace-nowrap text-ink">
        <span aria-hidden="true" className="text-muted">
          {c > 0 ? "▲ " : c < 0 ? "▼ " : ""}
        </span>
        {changeText(item)}
      </p>
      {item.latest && <p className="num text-[11px] text-muted">{shortDate(item.latest.date)}</p>}
      <div className="mt-2.5">
        <Sparkline data={item.spark} color="#1d4ed8" width={160} height={30} fluid />
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">
        <StatusBadge status={item.status} title={item.notice ?? item.provider} />
        <span className="min-w-0 truncate text-[11px] text-muted" title={`${item.provider} · ${item.seriesId}`}>
          {item.seriesId}
        </span>
      </div>
    </div>
  );
}

function FxTile({ fx }: { fx: FxInfo | null }) {
  return (
    <div className="card flex min-w-0 flex-col p-4">
      <h3 className="text-xs font-medium text-muted">USD / BHD</h3>
      <p className="num mt-1.5 text-2xl font-semibold tracking-tight text-ink">{fx ? fx.rate.toFixed(4) : "n/a"}</p>
      <p className="mt-0.5 text-xs text-ink">BHD per 1 USD</p>
      <p className="mt-2.5 text-[11px] leading-relaxed text-muted">Pegged at 0.376. Live rates sit very close to it.</p>
      <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-2.5">
        {fx && (fx.source === "peg" ? <PegBadge short title={`CBB Peg (0.376 BHD/USD). ${fx.notice ?? ""}`} /> : <StatusBadge status={fx.status} title={fx.provider} />)}
        <span className="min-w-0 truncate text-[11px] text-muted" title={fx ? `${fx.provider} · ${fx.asOf}` : undefined}>
          {fx?.source === "live" ? fx.asOf : ""}
        </span>
      </div>
    </div>
  );
}

export default function MacroStrip({
  summary,
  error,
  fx,
}: {
  summary: Envelope<MacroSummaryItem> | null;
  error: string | null;
  fx: FxInfo | null;
}) {
  const [policy, setPolicy] = useLocalStorage<"DFF" | "FEDFUNDS">("gro.policy", "DFF");
  const [showReal, setShowReal] = useLocalStorage<boolean>("gro.showReal", true);

  const items = summary?.observations ?? [];
  const pick = (id: string) => items.find((i) => i.id === id);
  const tiles = [pick("DGS10"), showReal ? pick("DFII10") : undefined, pick(policy), pick("CPI_YOY"), pick("DOLLAR")].filter(
    (x): x is MacroSummaryItem => Boolean(x),
  );

  return (
    <section aria-labelledby="macro-title">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="macro-title" className="text-base font-semibold text-ink">
            Macro indicators
          </h2>
          <p className="text-xs text-muted">Rates in percent. Daily changes in basis points (1 bp = 0.01 pt).</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented<"DFF" | "FEDFUNDS">
            label="Fed funds series"
            size="sm"
            value={policy}
            onChange={setPolicy}
            options={[
              { value: "DFF", label: "Fed funds daily", title: "DFF" },
              { value: "FEDFUNDS", label: "Monthly", title: "FEDFUNDS" },
            ]}
          />
          <label className="flex cursor-pointer items-center gap-2 text-xs text-ink">
            <input
              type="checkbox"
              checked={showReal}
              onChange={(e) => setShowReal(e.target.checked)}
              className="size-4 accent-[#1e3a8a]"
            />
            Real yield (DFII10)
          </label>
        </div>
      </div>
      {!summary && !error && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card h-40 animate-pulse" />
          ))}
        </div>
      )}
      {error && !summary && <p className="text-sm text-down">Could not load macro data: {error}</p>}
      {summary && (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
          {tiles.map((t) => (
            <Tile key={t.id} item={t} />
          ))}
          <FxTile fx={fx} />
        </div>
      )}
    </section>
  );
}
