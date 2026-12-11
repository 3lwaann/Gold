"use client";

import { useMemo } from "react";
import type { Currency } from "@/lib/constants";
import { calcLot, makePriceLookup, summarize, type Lot } from "@/lib/portfolio";
import type { Observation } from "@/lib/types";

/** Value every purchase. Simulated (demo) prices are never used for anyone's gold. */
export function usePortfolioValues({
  lots,
  spotUsdOz,
  spotDemo,
  history,
  historyDemo,
  bhdPerUsd,
  currency,
  today,
}: {
  lots: Lot[];
  spotUsdOz: number | null;
  spotDemo: boolean;
  history: Observation[] | null;
  historyDemo: boolean;
  bhdPerUsd: number;
  currency: Currency;
  today: string;
}) {
  const realSpot = spotDemo ? null : spotUsdOz;
  const realHistory = historyDemo ? null : history;
  const calcs = useMemo(() => {
    const priceOn = makePriceLookup(realHistory);
    return lots.map((l) => calcLot(l, { spotUsdOz: realSpot, bhdPerUsd, currency, priceOn, today }));
  }, [lots, realSpot, realHistory, bhdPerUsd, currency, today]);
  const summary = useMemo(() => summarize(calcs), [calcs]);
  return { calcs, summary, realSpot };
}

export type PortfolioValues = ReturnType<typeof usePortfolioValues>;
