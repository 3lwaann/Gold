"use client";

import { useCallback, useMemo } from "react";
import { sanitizeLots, type Lot } from "@/lib/portfolio";
import { useLocalStorage } from "./useLocalStorage";

const KEY = "gro.portfolio.v1";
const NONE: unknown = [];

function newId() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** The user's gold purchases, saved only in this browser. */
export function usePortfolio() {
  const [raw, setRaw] = useLocalStorage<unknown>(KEY, NONE);
  const lots = useMemo(() => sanitizeLots(raw), [raw]);

  const add = useCallback((lot: Omit<Lot, "id">) => setRaw(sanitizeLots([...lots, { ...lot, id: newId() }])), [lots, setRaw]);
  const remove = useCallback((id: string) => setRaw(lots.filter((l) => l.id !== id)), [lots, setRaw]);
  /** Add back or update a purchase, keeping its id. */
  const save = useCallback((lot: Lot) => setRaw(sanitizeLots([...lots.filter((l) => l.id !== lot.id), lot])), [lots, setRaw]);
  /** Merge imported purchases, skipping ids that already exist. */
  const merge = useCallback(
    (incoming: Lot[]) => {
      const ids = new Set(lots.map((l) => l.id));
      const added = incoming.filter((l) => !ids.has(l.id));
      setRaw(sanitizeLots([...lots, ...added]));
      return added.length;
    },
    [lots, setRaw],
  );

  const earliest = lots.length ? lots[0].date : null;
  return { lots, add, remove, save, merge, earliest };
}

export type PortfolioStore = ReturnType<typeof usePortfolio>;
