"use client";

import { useMemo, useState } from "react";
import {
  alignAsOf,
  allPositive,
  changes,
  frequencyForSpan,
  normalize,
  pearson,
  sliceRange,
} from "@/lib/analytics";
import { MACRO_SERIES, type Currency, type MacroSeriesId, type Unit } from "@/lib/constants";
import type { ChangeUnit } from "@/lib/format";
import type { ComparisonAnalysis } from "@/lib/story";
import type { Envelope, Observation, SeriesMeta } from "@/lib/types";
import { useJson } from "./useJson";
import { useLocalStorage } from "./useLocalStorage";

export type WindowKey = "1M" | "6M" | "1Y" | "5Y" | "10Y" | "MAX" | "CUSTOM";
export type ChartMode = "normalized" | "dual";

export const WINDOWS: { value: WindowKey; label: string }[] = [
  { value: "1M", label: "1M" },
  { value: "6M", label: "6M" },
  { value: "1Y", label: "1Y" },
  { value: "5Y", label: "5Y" },
  { value: "10Y", label: "10Y" },
  { value: "MAX", label: "MAX" },
  { value: "CUSTOM", label: "Custom" },
];

export const COMPARE_OPTIONS: MacroSeriesId[] = ["DFII10", "DGS10", "DFF", "FEDFUNDS", "CPI_YOY", "DOLLAR"];

function iso(d: Date) {
  return d.toISOString().slice(0, 10);
}

function windowStart(key: WindowKey, todayIso: string): string | undefined {
  const d = new Date(todayIso + "T00:00:00Z");
  switch (key) {
    case "1M":
      d.setUTCMonth(d.getUTCMonth() - 1);
      return iso(d);
    case "6M":
      d.setUTCMonth(d.getUTCMonth() - 6);
      return iso(d);
    case "1Y":
      d.setUTCFullYear(d.getUTCFullYear() - 1);
      return iso(d);
    case "5Y":
      d.setUTCFullYear(d.getUTCFullYear() - 5);
      return iso(d);
    case "10Y":
      d.setUTCFullYear(d.getUTCFullYear() - 10);
      return iso(d);
    default:
      return undefined;
  }
}

export interface ChartRow {
  t: number;
  date: string;
  gold?: number;
  comp?: number;
  goldIdx?: number;
  compIdx?: number;
  /** Latest known values on or before this date, for the tooltip. */
  goldLast?: { date: string; value: number; idx?: number };
  compLast?: { date: string; value: number; idx?: number };
}

type SeriesEnvelope = Envelope<Observation, SeriesMeta>;

export function useComparison(currency: Currency, unit: Unit) {
  const [windowKey, setWindowKey] = useLocalStorage<WindowKey>("gro.window", "1Y");
  const [compareId, setCompareId] = useLocalStorage<MacroSeriesId>("gro.compare", "DFII10");
  const [mode, setMode] = useLocalStorage<ChartMode>("gro.mode", "normalized");
  const [todayIso] = useState(() => iso(new Date()));
  const [customStart, setCustomStart] = useState(() => windowStart("5Y", todayIso)!);
  const [customEnd, setCustomEnd] = useState(todayIso);

  const customValid = customStart <= customEnd && customEnd <= todayIso;
  const start = windowKey === "CUSTOM" ? customStart : windowStart(windowKey, todayIso);
  const end = windowKey === "CUSTOM" ? customEnd : todayIso;
  const freq = frequencyForSpan(start ?? "1950-01-01", end);

  const qs = rangeQuery(start, end, freq);
  const ready = windowKey !== "CUSTOM" || customValid;
  const goldUrl = ready ? `/api/gold/history?${qs}&currency=${currency}&unit=${unit}` : null;
  const compUrl = ready ? `/api/macro/${compareId}?${qs}` : null;

  const gold = useJson<SeriesEnvelope>(goldUrl);
  const comp = useJson<SeriesEnvelope>(compUrl);

  const def = MACRO_SERIES[compareId];
  const compLabel = comp.data?.meta?.label ?? def.label;
  const compShort =
    compareId === "DOLLAR" && comp.data?.meta?.symbol ? `Dollar (${comp.data.meta.symbol})` : def.shortLabel;

  const model = useMemo(() => {
    const g = gold.data?.observations ?? [];
    const c = comp.data?.observations ?? [];
    if (!g.length || !c.length) return null;

    // Plot from the first date both series cover, so Base = 100 starts at the same point.
    const overlapStart = g[0].date > c[0].date ? g[0].date : c[0].date;
    const gs = sliceRange(g, overlapStart);
    const cs = sliceRange(c, overlapStart);
    const canNormalize = allPositive(gs) && allPositive(cs);
    const gn = canNormalize ? normalize(gs) : null;
    const cn = canNormalize ? normalize(cs) : null;

    const rows = new Map<string, ChartRow>();
    const row = (date: string) => {
      let r = rows.get(date);
      if (!r) {
        r = { t: Date.parse(date + "T00:00:00Z"), date };
        rows.set(date, r);
      }
      return r;
    };
    gs.forEach((p, i) => {
      const r = row(p.date);
      r.gold = p.value;
      if (gn) r.goldIdx = gn[i].value;
    });
    cs.forEach((p, i) => {
      const r = row(p.date);
      r.comp = p.value;
      if (cn) r.compIdx = cn[i].value;
    });
    const data = [...rows.values()].sort((a, b) => a.t - b.t);
    let gl: ChartRow["goldLast"];
    let cl: ChartRow["compLast"];
    for (const r of data) {
      if (r.gold !== undefined) gl = { date: r.date, value: r.gold, idx: r.goldIdx };
      if (r.comp !== undefined) cl = { date: r.date, value: r.comp, idx: r.compIdx };
      r.goldLast = gl;
      r.compLast = cl;
    }

    const aligned = alignAsOf(gs, cs);
    const rLevels = pearson(
      aligned.map((p) => p.a),
      aligned.map((p) => p.b),
    );
    const ch = changes(aligned, "index", def.kind);
    const rChanges = pearson(ch.xs, ch.ys);

    const goldChangePct = gs.length > 1 ? ((gs[gs.length - 1].value - gs[0].value) / gs[0].value) * 100 : null;
    const compChangeUnit = changeUnitFor(compareId, def.kind);
    let compChange: number | null = null;
    if (cs.length > 1) {
      const a = cs[0].value;
      const b = cs[cs.length - 1].value;
      compChange = compChangeUnit === "%" ? ((b - a) / a) * 100 : compChangeUnit === "pp" ? b - a : Math.round((b - a) * 100);
    }

    const firstGold = g[0].date;
    const firstComp = c[0].date;

    return {
      data,
      aligned,
      canNormalize,
      rLevels,
      rChanges,
      n: aligned.length,
      nChanges: ch.xs.length,
      goldChangePct,
      compChange,
      overlapStart,
      lastDate: data[data.length - 1]?.date ?? overlapStart,
      firstGold,
      firstComp,
    };
  }, [gold.data, comp.data, def.kind, compareId]);

  const lateStarts: string[] = [];
  if (model && start) {
    if (model.firstGold > addDays(start, 10)) lateStarts.push(`Gold data starts ${model.firstGold}`);
    if (model.firstComp > addDays(start, 40)) lateStarts.push(`${compShort} data starts ${model.firstComp}`);
  }

  const effectiveMode: ChartMode = model && !model.canNormalize ? "dual" : mode;

  const analysis: ComparisonAnalysis | null =
    model && gold.data && comp.data
      ? {
          compareId,
          compareLabel: compShort,
          windowLabel: windowKey === "CUSTOM" ? "custom" : windowKey,
          start: model.overlapStart,
          end: model.lastDate,
          freq: aligned(freq, def.frequency),
          n: model.n,
          rLevels: model.rLevels,
          nChanges: model.nChanges,
          rChanges: model.rChanges,
          goldChangePct: model.goldChangePct,
          compChange: model.compChange,
          compChangeUnit: changeUnitFor(compareId, def.kind),
          goldStatus: gold.data.status,
          compStatus: comp.data.status,
          goldProvider: gold.data.provider,
          compProvider: comp.data.provider,
        }
      : null;

  return {
    windowKey,
    setWindowKey,
    compareId,
    setCompareId,
    mode,
    setMode,
    effectiveMode,
    customStart,
    setCustomStart,
    customEnd,
    setCustomEnd,
    customValid,
    todayIso,
    start,
    end,
    freq,
    gold,
    comp,
    compLabel,
    compShort,
    def,
    model,
    lateStarts,
    analysis,
    loading: gold.loading || comp.loading,
  };
}

/** Correlation is computed at the coarser of the chart sampling and the series' native frequency. */
function aligned(freq: "daily" | "weekly" | "monthly", native: "daily" | "monthly") {
  return native === "monthly" ? "monthly" : freq;
}

/** CPI YoY changes read best in percentage points; other rates in basis points. */
export function changeUnitFor(id: MacroSeriesId, kind: "rate" | "index"): ChangeUnit {
  if (kind === "index") return "%";
  return id === "CPI_YOY" ? "pp" : "bps";
}

function rangeQuery(start: string | undefined, end: string, freq: string): string {
  return `${start ? `start=${start}&` : ""}end=${end}&freq=${freq}`;
}

function addDays(isoDate: string, days: number) {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export type Comparison = ReturnType<typeof useComparison>;
