"use client";

import {
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { describeStrength } from "@/lib/analytics";
import { MACRO_SERIES, type Currency, type Unit } from "@/lib/constants";
import { changeText, money, num, pct, shortDate, signed, unitLabel } from "@/lib/format";
import { changeUnitFor, COMPARE_OPTIONS, WINDOWS, type ChartMode, type ChartRow, type Comparison, type WindowKey } from "@/hooks/useComparison";
import Segmented from "./Segmented";
import StatusBadge from "./StatusBadge";

const GOLD = "#b45309";
const COMP = "#1d4ed8";

function tickDate(t: number, spanDays: number) {
  const d = new Date(t);
  if (spanDays > 3 * 365) return d.toLocaleDateString("en-US", { year: "numeric", timeZone: "UTC" });
  if (spanDays > 120) return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Evenly spaced calendar ticks: years for long spans, months for medium ones. */
function timeTicks(min: number, max: number): number[] | undefined {
  const spanDays = (max - min) / 86_400_000;
  if (spanDays <= 120) return undefined;
  const ticks: number[] = [];
  const start = new Date(min);
  if (spanDays > 3 * 365) {
    const years = spanDays / 365;
    const step = years > 40 ? 10 : years > 20 ? 5 : years > 10 ? 2 : 1;
    let y = Math.ceil(start.getUTCFullYear() / step) * step;
    for (; ; y += step) {
      const t = Date.UTC(y, 0, 1);
      if (t > max) break;
      if (t >= min) ticks.push(t);
    }
  } else {
    const months = spanDays / 30.4;
    const step = months > 24 ? 6 : months > 10 ? 3 : 1;
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    while (d.getUTCMonth() % step !== 0) d.setUTCMonth(d.getUTCMonth() + 1);
    for (; d.getTime() <= max; d.setUTCMonth(d.getUTCMonth() + step)) ticks.push(d.getTime());
  }
  return ticks.length >= 2 ? ticks : undefined;
}

function compFmt(v: number, kind: "rate" | "index") {
  return kind === "rate" ? `${num(v)}%` : num(v, 2);
}

interface TipProps {
  active?: boolean;
  payload?: { payload: ChartRow }[];
  mode: ChartMode;
  currency: Currency;
  compShort: string;
  kind: "rate" | "index";
}

function ChartTooltip({ active, payload, mode, currency, compShort, kind }: TipProps) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  const g = r.goldLast;
  const cp = r.compLast;
  const asOf = (d: string) => (d !== r.date ? `, ${shortDate(d)}` : "");
  const line = (color: string, dashed = false) => (
    <svg width="14" height="6" aria-hidden="true" className="shrink-0">
      <line x1="0" y1="3" x2="14" y2="3" stroke={color} strokeWidth="2" strokeDasharray={dashed ? "4 2" : undefined} />
    </svg>
  );
  return (
    <div className="rounded-lg border border-hairline bg-white/95 px-3 py-2 text-xs shadow-[0_4px_16px_rgba(15,23,42,0.08)] backdrop-blur">
      <p className="mb-1.5 font-medium text-muted">{shortDate(r.date)}</p>
      {g && (
        <p className="flex items-center gap-2">
          {line(GOLD)}
          <span className="num font-semibold text-ink">
            {mode === "normalized" && g.idx !== undefined ? num(g.idx, 1) : money(g.value, currency)}
          </span>
          <span className="num text-muted">
            Gold{mode === "normalized" && g.idx !== undefined ? ` (${money(g.value, currency)})` : ""}
            {asOf(g.date)}
          </span>
        </p>
      )}
      {cp && (
        <p className="mt-1 flex items-center gap-2">
          {line(COMP, true)}
          <span className="num font-semibold text-ink">
            {mode === "normalized" && cp.idx !== undefined ? num(cp.idx, 1) : compFmt(cp.value, kind)}
          </span>
          <span className="num text-muted">
            {compShort}
            {mode === "normalized" && cp.idx !== undefined ? ` (${compFmt(cp.value, kind)})` : ""}
            {asOf(cp.date)}
          </span>
        </p>
      )}
    </div>
  );
}

interface LabelPos {
  x?: number | string;
  y?: number | string;
  index?: number;
}

function EndLabel({ x: xr, y: yr, index, last, text, color, dy = 0 }: LabelPos & { last: number; text: string; color: string; dy?: number }) {
  const x = Number(xr);
  const y = Number(yr);
  if (index !== last || !Number.isFinite(x) || !Number.isFinite(y)) return <g />;
  return (
    <g>
      <circle cx={x} cy={y} r={4} fill={color} stroke="#fff" strokeWidth={2} />
      <text x={x + 8} y={y + 4 + dy} fontSize={11} fontWeight={600} fill="#0f172a">
        {text}
      </text>
    </g>
  );
}

export default function ComparisonChart({ c, currency, unit }: { c: Comparison; currency: Currency; unit: Unit }) {
  const { model, effectiveMode, def, compShort } = c;
  const anyDemo = c.gold.data?.status === "demo" || c.comp.data?.status === "demo";
  const data = model?.data ?? [];
  const spanDays = data.length > 1 ? (data[data.length - 1].t - data[0].t) / 86_400_000 : 30;
  const ticks = data.length > 1 ? timeTicks(data[0].t, data[data.length - 1].t) : undefined;
  const dual = effectiveMode === "dual";

  let lastGold = -1;
  let lastComp = -1;
  data.forEach((r, i) => {
    if (r.gold !== undefined) lastGold = i;
    if (r.comp !== undefined) lastComp = i;
  });
  // Nudge end labels apart when the two lines finish close together.
  const goldKey = effectiveMode === "normalized" ? "goldIdx" : "gold";
  const compKey = effectiveMode === "normalized" ? "compIdx" : "comp";

  const notDemo = (n: string | undefined) => (n && !n.startsWith("Demo Mode") ? n : undefined);
  const notices = [
    notDemo(c.gold.data?.notice),
    notDemo(c.comp.data?.notice),
    model && !model.canNormalize && c.mode === "normalized"
      ? `Base = 100 is undefined because ${compShort} is zero or negative in this window, so dual axes are shown instead.`
      : undefined,
    c.lateStarts.length ? `${c.lateStarts.join(". ")}. The chart starts where both series have data.` : undefined,
  ].filter((x): x is string => Boolean(x));
  const uniqueNotices = [...new Set(notices)].filter((n, _, all) => !all.some((o) => o !== n && o.includes(n)));

  return (
    <section className="card flex h-full flex-col p-5 sm:p-6" aria-labelledby="chart-title">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="chart-title" className="text-base font-semibold text-ink">
            Gold vs {compShort}
          </h2>
          <p className="text-xs text-muted">
            {c.compLabel}. Sampling: {c.freq}
            {def.frequency === "monthly" ? " (gold uses month-end closes for the monthly series)" : ""}.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="compare-select">
            Compare gold with
          </label>
          <select
            id="compare-select"
            value={c.compareId}
            onChange={(e) => c.setCompareId(e.target.value as typeof c.compareId)}
            className="rounded-lg border border-hairline bg-white px-2.5 py-1.5 text-[13px] font-medium text-ink focus:border-primary focus:outline-none"
          >
            {COMPARE_OPTIONS.map((id) => (
              <option key={id} value={id}>
                vs {MACRO_SERIES[id].shortLabel === "Dollar" ? "Dollar index" : MACRO_SERIES[id].shortLabel}
              </option>
            ))}
          </select>
          <Segmented<ChartMode>
            label="Chart mode"
            value={c.mode}
            onChange={c.setMode}
            options={[
              { value: "normalized", label: "Base = 100" },
              { value: "dual", label: "Dual axis" },
            ]}
          />
        </div>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Segmented<WindowKey> label="Time window" value={c.windowKey} onChange={c.setWindowKey} options={WINDOWS} size="sm" />
        {c.windowKey === "CUSTOM" && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <label className="flex items-center gap-1 text-muted">
              From
              <input
                type="date"
                value={c.customStart}
                max={c.customEnd}
                min="1950-01-01"
                onChange={(e) => e.target.value && c.setCustomStart(e.target.value)}
                className="num rounded-md border border-hairline px-2 py-1 text-ink"
              />
            </label>
            <label className="flex items-center gap-1 text-muted">
              To
              <input
                type="date"
                value={c.customEnd}
                min={c.customStart}
                max={c.todayIso}
                onChange={(e) => e.target.value && c.setCustomEnd(e.target.value)}
                className="num rounded-md border border-hairline px-2 py-1 text-ink"
              />
            </label>
            {!c.customValid && <span className="text-down">Pick a start date before the end date.</span>}
          </div>
        )}
      </div>

      <div className="mt-4 grid flex-1 gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="flex min-w-0 flex-col">
          <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" aria-label="Legend">
            <span className="flex items-center gap-1.5 text-ink">
              <svg width="18" height="6" aria-hidden="true">
                <line x1="0" y1="3" x2="18" y2="3" stroke={GOLD} strokeWidth="2" />
              </svg>
              Gold ({currency}/{unitLabel(unit, true)})
              {c.gold.data && <StatusBadge status={c.gold.data.status} title={`${c.gold.data.provider}`} />}
            </span>
            <span className="flex items-center gap-1.5 text-ink">
              <svg width="18" height="6" aria-hidden="true">
                <line x1="0" y1="3" x2="18" y2="3" stroke={COMP} strokeWidth="2" strokeDasharray="4 2" />
              </svg>
              {compShort} ({def.kind === "rate" ? "%" : "index"})
              {c.comp.data && <StatusBadge status={c.comp.data.status} title={`${c.comp.data.provider}`} />}
            </span>
          </div>
          <div className={`relative h-[340px] transition-opacity sm:h-[380px] xl:h-auto xl:min-h-[380px] xl:flex-1 ${c.loading ? "opacity-50" : ""}`}>
            {anyDemo && (
              <span className="pointer-events-none absolute top-2 left-14 z-10 rounded bg-[#f5f3ff] px-2 py-0.5 text-[11px] font-semibold text-[#6d28d9]">
                Simulated sample data
              </span>
            )}
            {!model && (
              <div className="grid h-full place-items-center rounded-xl bg-canvas text-sm text-muted">
                {c.gold.error || c.comp.error ? `Could not load chart data: ${c.gold.error ?? c.comp.error}` : "Loading chart data..."}
              </div>
            )}
            {model && (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={data} margin={{ top: 8, right: dual ? 8 : 92, bottom: 0, left: 0 }}>
                  <CartesianGrid vertical={false} stroke="#eef2f7" />
                  <XAxis
                    dataKey="t"
                    type="number"
                    scale="time"
                    domain={["dataMin", "dataMax"]}
                    tickFormatter={(t: number) => tickDate(t, spanDays)}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    tickLine={false}
                    axisLine={{ stroke: "#cbd5e1" }}
                    ticks={ticks}
                    minTickGap={ticks ? 8 : 48}
                    className="num"
                  />
                  {effectiveMode === "normalized" ? (
                    <YAxis
                      yAxisId="left"
                      domain={["auto", "auto"]}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      tickLine={false}
                      axisLine={false}
                      width={48}
                      tickFormatter={(v: number) => num(v, 0)}
                      className="num"
                    />
                  ) : (
                    <>
                      <YAxis
                        yAxisId="left"
                        domain={["auto", "auto"]}
                        tick={{ fontSize: 11, fill: GOLD }}
                        tickLine={false}
                        axisLine={false}
                        width={currency === "BHD" ? 64 : 58}
                        tickFormatter={(v: number) => money(v, currency, 0)}
                        className="num"
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        domain={["auto", "auto"]}
                        tick={{ fontSize: 11, fill: COMP }}
                        tickLine={false}
                        axisLine={false}
                        width={44}
                        tickFormatter={(v: number) => (def.kind === "rate" ? `${num(v, 1)}%` : num(v, 0))}
                        className="num"
                      />
                    </>
                  )}
                  {effectiveMode === "normalized" && (
                    <ReferenceLine yAxisId="left" y={100} stroke="#94a3b8" strokeDasharray="3 3" />
                  )}
                  <Tooltip
                    cursor={{ stroke: "#94a3b8", strokeWidth: 1 }}
                    content={<ChartTooltip mode={effectiveMode} currency={currency} compShort={compShort} kind={def.kind} />}
                    isAnimationActive={false}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey={goldKey}
                    stroke={GOLD}
                    strokeWidth={2}
                    dot={false}
                    activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
                    connectNulls
                    isAnimationActive={false}
                    label={
                      dual
                        ? undefined
                        : (p: LabelPos) => <EndLabel key="gl" {...p} last={lastGold} text="Gold" color={GOLD} dy={-6} />
                    }
                  />
                  <Line
                    yAxisId={effectiveMode === "normalized" ? "left" : "right"}
                    type={def.frequency === "monthly" ? "linear" : "monotone"}
                    dataKey={compKey}
                    stroke={COMP}
                    strokeWidth={2}
                    strokeDasharray="5 3"
                    dot={def.frequency === "monthly" && data.length < 40 ? { r: 3, fill: COMP, stroke: "#fff", strokeWidth: 1.5 } : false}
                    activeDot={{ r: 4, stroke: "#fff", strokeWidth: 2 }}
                    connectNulls
                    isAnimationActive={false}
                    label={
                      dual
                        ? undefined
                        : (p: LabelPos) => <EndLabel key="cl" {...p} last={lastComp} text={compShort} color={COMP} dy={8} />
                    }
                  />
                </LineChart>
              </ResponsiveContainer>
            )}
          </div>
          {uniqueNotices.length > 0 && (
            <ul className="mt-3 space-y-1 text-xs text-[#92400e]">
              {uniqueNotices.map((n) => (
                <li key={n}>{n}</li>
              ))}
            </ul>
          )}
          <p className="mt-2 text-[11px] text-muted">
            Sources: {c.gold.data?.provider ?? "..."} (gold) · {c.comp.data?.provider ?? "..."} ({c.comp.data?.seriesId ?? c.compareId})
          </p>
        </div>

        <CorrelationPanel c={c} />
      </div>

      {model && <DataTable c={c} currency={currency} />}
    </section>
  );
}

function CorrelationPanel({ c }: { c: Comparison }) {
  const m = c.model;
  const a = c.analysis;
  const r = (v: number | null | undefined) => (v === null || v === undefined ? "n/a" : signed(v, 2));
  return (
    <aside className="rounded-xl border border-hairline bg-canvas p-4" aria-label="Correlation">
      <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">Pearson correlation (r)</h3>
      <dl className="mt-3 space-y-3">
        <div>
          <dt className="text-xs text-muted">On {a?.freq ?? c.freq} changes</dt>
          <dd className="num text-3xl font-semibold tracking-tight text-ink">{r(m?.rChanges)}</dd>
          <dd className="num text-xs text-muted">
            n = {m?.nChanges ?? 0}
            {m?.rChanges !== null && m?.rChanges !== undefined ? ` · ${describeStrength(m.rChanges)}` : ""}
          </dd>
        </div>
        <div className="border-t border-hairline pt-3">
          <dt className="text-xs text-muted">On levels</dt>
          <dd className="num text-xl font-semibold text-ink">{r(m?.rLevels)}</dd>
          <dd className="num text-xs text-muted">n = {m?.n ?? 0} aligned dates</dd>
        </div>
        <div className="border-t border-hairline pt-3">
          <dt className="text-xs text-muted">Change over window</dt>
          <dd className="num mt-0.5 text-sm text-ink">
            Gold <span className="font-semibold">{m?.goldChangePct != null ? pct(m.goldChangePct, 1) : "n/a"}</span>
          </dd>
          <dd className="num text-sm text-ink">
            {c.compShort}{" "}
            <span className="font-semibold">
              {changeText(m?.compChange ?? null, changeUnitFor(c.compareId, c.def.kind))}
            </span>
          </dd>
        </div>
      </dl>
      {m && (
        <p className="num mt-3 border-t border-hairline pt-3 text-[11px] leading-relaxed text-muted">
          {shortDate(m.overlapStart)} to {shortDate(m.lastDate)}.
          {m.n > 0 && m.n < 30 ? " Small sample: treat r with caution." : ""}
          {a && (a.goldStatus === "demo" || a.compStatus === "demo") ? " Uses simulated data, so r is not meaningful." : ""}
        </p>
      )}
    </aside>
  );
}

function DataTable({ c, currency }: { c: Comparison; currency: Currency }) {
  const rows = (c.model?.aligned ?? []).slice(-120).reverse();
  return (
    <details className="mt-4 rounded-xl border border-hairline">
      <summary className="px-4 py-2.5 text-xs font-medium text-primary">Show data table (aligned dates used for r)</summary>
      <div className="max-h-72 overflow-auto border-t border-hairline">
        <table className="num w-full text-xs">
          <thead className="sticky top-0 bg-white text-left text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Date</th>
              <th className="px-4 py-2 text-right font-medium">Gold ({currency})</th>
              <th className="px-4 py-2 text-right font-medium">{c.compShort}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.date} className="border-t border-hairline">
                <td className="px-4 py-1.5 text-muted">{r.date}</td>
                <td className="px-4 py-1.5 text-right text-ink">{money(r.a, currency)}</td>
                <td className="px-4 py-1.5 text-right text-ink">{compFmt(r.b, c.def.kind)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {(c.model?.aligned.length ?? 0) > 120 && (
          <p className="px-4 py-2 text-[11px] text-muted">Showing the latest 120 of {c.model!.aligned.length} rows.</p>
        )}
      </div>
    </details>
  );
}
