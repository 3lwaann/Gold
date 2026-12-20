"use client";

import { useEffect, useSyncExternalStore } from "react";

export const TABS: readonly { id: string; label: string; short?: string }[] = [
  { id: "overview", label: "Today" },
  { id: "my-gold", label: "My gold" },
  { id: "markets", label: "Markets" },
  { id: "tools", label: "Tools" },
  { id: "news", label: "News" },
  { id: "about", label: "About the data", short: "About" },
];

export type TabId = "overview" | "my-gold" | "markets" | "tools" | "news" | "about";

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  window.addEventListener("popstate", cb);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener("popstate", cb);
  };
}

/** The open tab lives in the URL hash (#my-gold), so links, refresh and the back button all work. */
export function useTab(): TabId {
  const hash = useSyncExternalStore(
    subscribe,
    () => window.location.hash.slice(1),
    () => "",
  );
  const tab = (TABS.find((t) => t.id === hash)?.id ?? "overview") as TabId;
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [tab]);
  return tab;
}
