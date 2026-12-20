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
    <div className="flex min-w-0 flex-col rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10" title={`${item.label}. Source: ${item.provider} (${item.seriesId})`}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="truncate text-sm font-medium text-pine-muted">{item.shortLabel}</h3>
        <span className="on-pine"><StatusBadge status={item.status} title={item.notice ?? `${item.provider} · ${item.seriesId}`} /></span>
      </div>
      <p className="display num mt-1 text-3xl text-pine-ink">{value}</p>
      <p className="num text-sm whitespace-nowrap text-pine-muted">
        <span className="text-pine-ink">
          <span aria-hidden="true">{c > 0 ? "▲ " : c < 0 ? "▼ " : ""}</span>
          {changeText(item)}
        </span>
        {item.latest ? ` · ${shortDate(item.latest.date)}` : ""}
      </p>
      <div className="mt-auto pt-3">
        <Sparkline data={item.spark} color="#d8a440" width={160} height={28} fluid />
      </div>
    </div>
  );
}

function FxTile({ fx }: { fx: FxInfo | null }) {
  return (
    <div className="flex min-w-0 flex-col rounded-2xl bg-white/[0.07] p-4 ring-1 ring-white/10" title={fx?.notice ?? fx?.provider}>
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-medium text-pine-muted">USD / BHD</h3>
        {fx && <span className="on-pine">{fx.source === "peg" ? <PegBadge short title={`CBB Peg (0.376 BHD/USD). ${fx.notice ?? ""}`} /> : <StatusBadge status={fx.status} title={`${fx.provider} · ${fx.asOf}`} />}</span>}
      </div>
      <p className="display num mt-1 text-3xl text-pine-ink">{fx ? fx.rate.toFixed(4) : "n/a"}</p>
      <p className="text-sm text-pine-muted">BHD per 1 USD{fx?.source === "live" ? ` · ${shortDate(fx.asOf)}` : ""}</p>
      <p className="mt-auto pt-3 text-sm leading-snug text-pine-muted">Pegged at 0.376 by the Central Bank of Bahrain.</p>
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
    <section aria-labelledby="macro-title" className="card-pine rise p-5 sm:p-7">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="macro-title" className="display text-2xl text-pine-ink">
            Indicators
          </h2>
          <p className="text-sm text-pine-muted">Latest U.S. figures with a 3-month trend. 1 bps = 0.01 percentage points.</p>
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
          <label className="flex cursor-pointer items-center gap-2 text-sm text-pine-muted">
            <input
              type="checkbox"
              checked={showReal}
              onChange={(e) => setShowReal(e.target.checked)}
              className="size-4 accent-[var(--primary)]"
            />
            Show real yield
          </label>
        </div>
      </div>
      {!summary && !error && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6" aria-busy="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-white/10" />
          ))}
        </div>
      )}
      {error && !summary && <p className="text-sm text-[#ff9a8a]">Could not load macro data: {error}</p>}
      {summary && (
        <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 ${tiles.length >= 5 ? "xl:grid-cols-6" : "xl:grid-cols-5"}`}>
          {tiles.map((t) => (
            <Tile key={t.id} item={t} />
          ))}
          <FxTile fx={fx} />
        </div>
      )}
    </section>
  );
}
