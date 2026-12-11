// Deterministic sample series for Demo Mode. Clearly labelled; never presented as real data.

import type { Observation } from "../types";
import { toIsoDate } from "./http";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gauss(rand: () => number): number {
  const u = Math.max(rand(), 1e-12);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function businessDays(start: Date, end: Date): string[] {
  const out: string[] = [];
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), start.getUTCDate()));
  while (d <= end) {
    const wd = d.getUTCDay();
    if (wd !== 0 && wd !== 6) out.push(toIsoDate(d));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

function monthStarts(start: Date, end: Date): string[] {
  const out: string[] = [];
  const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1));
  while (d <= end) {
    out.push(toIsoDate(d));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return out;
}

const DEMO_START = new Date(Date.UTC(2000, 0, 3));

/** Geometric random walk, seeded so it is identical on every request. */
function walk(dates: string[], seed: number, start: number, drift: number, vol: number, floor?: number) {
  const rand = mulberry32(seed);
  let v = start;
  return dates.map((date) => {
    v = v * Math.exp(drift + vol * gauss(rand));
    if (floor !== undefined) v = Math.max(floor, v);
    return { date, value: Math.round(v * 100) / 100 };
  });
}

/** Mean-reverting walk for rate-like series (values in percent). */
function rateWalk(dates: string[], seed: number, start: number, mean: number, vol: number, min: number) {
  const rand = mulberry32(seed);
  let v = start;
  return dates.map((date) => {
    v = v + 0.002 * (mean - v) + vol * gauss(rand);
    v = Math.max(min, v);
    return { date, value: Math.round(v * 100) / 100 };
  });
}

export function demoSeries(id: string, now = new Date()): Observation[] {
  const daily = businessDays(DEMO_START, now);
  const monthly = monthStarts(DEMO_START, now);
  switch (id) {
    case "GOLD":
      return walk(daily, 11, 290, 0.00033, 0.0105);
    case "DGS10":
      return rateWalk(daily, 22, 6.4, 3.4, 0.045, 0.4);
    case "DFII10":
      return rateWalk(daily, 33, 3.9, 1.1, 0.04, -1.2);
    case "DFF":
      return rateWalk(daily, 44, 5.4, 2.6, 0.03, 0.05);
    case "FEDFUNDS":
      return rateWalk(monthly, 45, 5.4, 2.6, 0.12, 0.05);
    case "CPI_YOY":
      return rateWalk(monthly, 55, 2.7, 2.6, 0.25, -1.5);
    case "DOLLAR":
      return walk(daily, 66, 101, 0.00001, 0.004);
    default:
      return [];
  }
}

export const DEMO_NOTICE =
  "Demo Mode: simulated sample series. Add API keys to .env.local to load real data.";
