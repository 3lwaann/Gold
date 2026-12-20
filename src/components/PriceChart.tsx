"use client";

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { resample, shiftMonths } from "@/lib/analytics";
import { tickDate, timeTicks } from "@/lib/chartTime";
import { GRAMS_PER_TROY_OUNCE, type Currency, type Unit } from "@/lib/constants";
import { money, pct, shortDate } from "@/lib/format";
import type { Observation } from "@/lib/types";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import Segmented from "./Segmented";

const GOLD = "var(--series-gold)";
type Range = "1M" | "3M" | "6M" | "1Y" | "5Y";
const MONTHS: Record<Range, number> = { "1M": 1, "3M": 3, "6M": 6, "1Y": 12, "5Y": 60 };
const RANGE_LABEL: Record<Range, string> = { "1M": "1 month", "3M": "3 months", "6M": "6 months", "1Y": "1 year", "5Y": "5 years" };

interface Row {
  t: number;
  date: string;
  v: number;
}

function Tip({ active, payload, currency }: { active?: boolean; payload?: { payload: Row }[]; currency: Currency }) {
  if (!active || !payload?.length) return null;
  const r = payload[0].payload;
  return (
    <div className="rounded-lg border border-hairline bg-surface px-3 py-2 shadow-[0_4px_16px_rgba(15,23,42,0.08)]">
      <p className="num text-[15px] font-semibold text-ink">{money(r.v, currency)}</p>
      <p className="text-xs text-muted">{shortDate(r.date)}</p>
    </div>
  );
}

/** Gold price over a chosen range, from daily closes (USD/oz converted for display). */
export default function PriceChart({
  history,
  isDemo,
  bhdPerUsd,
  currency,
  unit,
}: {
  history: Observation[] | null;
  isDemo: boolean;
  bhdPerUsd: number;
  currency: Currency;
  unit: Unit;
}) {
  const [range, setRange] = useLocalStorage<Range>("gro.priceRange", "6M");
  const factor = (currency === "BHD" ? bhdPerUsd : 1) / (unit === "gram" ? GRAMS_PER_TROY_OUNCE : 1);

  let rows: Row[] = [];
  if (history && history.length > 1) {
    const from = shiftMonths(history[history.length - 1].date, -MONTHS[range]);
    const slice = history.filter((o) => o.date >= from);
    const series = range === "5Y" ? resample(slice, "weekly") : slice;
    rows = series.map((o) => ({ t: Date.parse(o.date + "T00:00:00Z"), date: o.date, v: o.value * factor }));
  }
  const first = rows[0];
  const last = rows[rows.length - 1];
  const change = first && last ? ((last.v - first.v) / first.v) * 100 : null;
  const spanDays = first && last ? (last.t - first.t) / 86_400_000 : 0;
  const ticks = first && last ? timeTicks(first.t, last.t) : undefined;
  const lo = rows.length ? Math.min(...rows.map((r) => r.v)) : 0;
  const hi = rows.length ? Math.max(...rows.map((r) => r.v)) : 0;
  const digits = hi - lo < 5 ? 2 : hi - lo < 50 ? 1 : 0;
  // If the history is shorter than the chosen range, say where it really starts.
  const target = last ? Date.parse(shiftMonths(last.date, -MONTHS[range]) + "T00:00:00Z") : 0;
  const coversRange = first ? first.t - target <= 7 * 86_400_000 : true;

  return (
    <div className="flex h-full min-w-0 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-[15px] font-semibold text-ink">Price history</h3>
          <p className="text-sm text-muted">
            {change === null ? (
              "Loading..."
            ) : (
              <>
                <span className={`font-medium ${change > 0 ? "text-up" : change < 0 ? "text-down" : "text-ink"}`}>
                  <span aria-hidden="true">{change > 0 ? "▲ " : change < 0 ? "▼ " : ""}</span>
                  {pct(change, 1)}
                </span>{" "}
                over {coversRange ? RANGE_LABEL[range] : `since ${shortDate(first.date)}`}
                {isDemo && <span className="ml-2 font-medium text-demo">Sample data</span>}
              </>
            )}
          </p>
        </div>
        <Segmented<Range>
          label="Chart range"
          size="sm"
          value={range}
          onChange={setRange}
          options={(Object.keys(MONTHS) as Range[]).map((r) => ({ value: r, label: r }))}
        />
      </div>
      <div className="mt-4 h-[260px] min-h-0 flex-1 sm:h-[300px] lg:h-auto lg:min-h-[300px]">
        {rows.length > 1 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={rows} margin={{ top: 8, right: 4, bottom: 0, left: 4 }}>
              <defs>
                <linearGradient id="goldFill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={GOLD} stopOpacity={0.14} />
                  <stop offset="100%" stopColor={GOLD} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--grid)" />
              <XAxis
                dataKey="t"
                type="number"
                scale="time"
                domain={["dataMin", "dataMax"]}
                ticks={ticks}
                minTickGap={ticks ? 8 : 56}
                tickFormatter={(t: number) => tickDate(t, spanDays)}
                tick={{ fontSize: 12, fill: "var(--muted)" }}
                tickLine={false}
                axisLine={false}
                className="num"
              />
              <YAxis
                orientation="right"
                domain={["auto", "auto"]}
                tickFormatter={(v: number) => money(v, currency, digits)}
                tick={{ fontSize: 12, fill: "var(--muted)" }}
                tickLine={false}
                axisLine={false}
                width={currency === "BHD" ? 76 : 64}
                className="num"
              />
              <Tooltip cursor={{ stroke: "var(--muted)", strokeWidth: 1 }} content={<Tip currency={currency} />} isAnimationActive={false} />
              <Area
                type="monotone"
                dataKey="v"
                stroke={GOLD}
                strokeWidth={2}
                fill="url(#goldFill)"
                isAnimationActive={false}
                activeDot={{ r: 4, fill: GOLD, stroke: "#fff", strokeWidth: 2 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="grid h-full min-h-[260px] place-items-center rounded-xl bg-canvas text-sm text-muted">
            {history ? "Not enough price history to draw a chart." : "Loading price history..."}
          </div>
        )}
      </div>
    </div>
  );
}
