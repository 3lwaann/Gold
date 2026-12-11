"use client";

import { useEffect, useState } from "react";

interface State<T> {
  url: string | null;
  data: T | null;
  error: string | null;
}

/**
 * Fetch JSON from an internal API route. Keeps the previous data while a new URL loads,
 * so charts hold their frame instead of flashing. Optional polling pauses in hidden tabs.
 */
export function useJson<T>(url: string | null, refreshMs?: number) {
  const [state, setState] = useState<State<T>>({ url: null, data: null, error: null });

  useEffect(() => {
    if (!url) return;
    let alive = true;
    let ctrl = new AbortController();

    const load = async () => {
      ctrl.abort();
      ctrl = new AbortController();
      try {
        const res = await fetch(url, { signal: ctrl.signal });
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? `Request failed (${res.status})`);
        if (alive) setState({ url, data: body as T, error: null });
      } catch (e) {
        if (!alive || (e instanceof DOMException && e.name === "AbortError")) return;
        setState((s) => ({ url, data: s.data, error: e instanceof Error ? e.message : String(e) }));
      }
    };

    load();
    const id = refreshMs
      ? setInterval(() => {
          if (document.visibilityState === "visible") load();
        }, refreshMs)
      : undefined;
    return () => {
      alive = false;
      ctrl.abort();
      if (id) clearInterval(id);
    };
  }, [url, refreshMs]);

  return { data: state.data, error: state.error, loading: state.url !== url };
}
