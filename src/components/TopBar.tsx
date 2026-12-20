"use client";

import type { ReactNode } from "react";
import type { Currency, Unit } from "@/lib/constants";
import type { DataStatus } from "@/lib/types";
import { WRAP } from "@/lib/ui";
import { useNow } from "@/hooks/useNow";
import { TABS, type TabId } from "@/hooks/useTab";
import Logo from "./Logo";
import Segmented from "./Segmented";
import StatusBadge from "./StatusBadge";

const ICONS: Record<string, ReactNode> = {
  overview: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" />,
  "my-gold": (
    <>
      <path d="M3 18l3-8h12l3 8z" />
      <path d="M9 10l1.5-4h3L15 10" />
    </>
  ),
  markets: <path d="M3 17l6-6 4 4 8-9M15 6h6v6" />,
  tools: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="2.5" />
      <path d="M8.5 7.5h7M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01" />
    </>
  ),
  news: (
    <>
      <path d="M5 4h11a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z" />
      <path d="M18 9h2v9a2 2 0 0 1-2 2M8.5 8.5h6M8.5 12h6" />
    </>
  ),
  about: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5M12 8h.01" />
    </>
  ),
};

function Icon({ id }: { id: string }) {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {ICONS[id]}
    </svg>
  );
}

export default function TopBar({
  tab,
  status,
  statusTitle,
  currency,
  unit,
  dark,
  hidden,
  onCurrency,
  onUnit,
  onDark,
  onHidden,
}: {
  tab: TabId;
  status: DataStatus | null;
  statusTitle: string;
  currency: Currency;
  unit: Unit;
  dark: boolean;
  hidden: boolean;
  onCurrency: (c: Currency) => void;
  onUnit: (u: Unit) => void;
  onDark: (d: boolean) => void;
  onHidden: (h: boolean) => void;
}) {
  const now = new Date(useNow(15_000));
  const date = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
  const main = TABS.filter((t) => t.id !== "about");

  return (
    <>
      <header className="glass z-30 border-b border-hairline md:sticky md:top-0">
        <div className={`${WRAP} flex flex-wrap items-center gap-x-6 gap-y-3 py-3`}>
          <div className="flex min-w-0 items-center gap-3">
            <Logo />
            <div className="min-w-0">
              <h1 className="truncate text-[15px] leading-tight font-semibold tracking-tight text-ink">Gold Research Observatory</h1>
              <p className="truncate text-[13px] text-muted">
                <time dateTime={now.toISOString()}>
                  {date}, {time}
                </time>
              </p>
            </div>
          </div>

          <nav aria-label="Sections" className="ml-4 hidden items-center gap-1 md:flex">
            {main.map((t) => (
              <a
                key={t.id}
                href={`#${t.id}`}
                aria-current={t.id === tab ? "page" : undefined}
                className={`rounded-full px-3.5 py-1.5 text-[14px] font-medium transition-colors ${
                  t.id === tab ? "bg-pine text-pine-ink" : "text-soft hover:bg-tint"
                }`}
              >
                {t.label}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex flex-wrap items-center gap-2.5">
            {status && <StatusBadge status={status} title={statusTitle} size="md" />}
            <Segmented<Currency>
              label="Currency"
              value={currency}
              onChange={onCurrency}
              options={[
                { value: "USD", label: "USD" },
                { value: "BHD", label: "BHD" },
              ]}
            />
            <Segmented<Unit>
              label="Unit"
              value={unit}
              onChange={onUnit}
              options={[
                { value: "troy_ounce", label: "Ounce" },
                { value: "gram", label: "Gram", title: "1 troy oz = 31.1034768 g" },
              ]}
            />
            <details className="relative">
              <summary aria-label="Settings" className="grid size-9 place-items-center rounded-full bg-tint text-ink">
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                  <circle cx="5" cy="12" r="1.2" />
                  <circle cx="12" cy="12" r="1.2" />
                  <circle cx="19" cy="12" r="1.2" />
                </svg>
              </summary>
              <div className="card absolute right-0 z-40 mt-2 w-64 space-y-1 p-2 shadow-2xl ring-1 ring-[var(--hairline)]">
                <button type="button" role="switch" aria-checked={dark} onClick={() => onDark(!dark)} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-tint">
                  Dark mode <span className="text-sm text-muted">{dark ? "On" : "Off"}</span>
                </button>
                <button type="button" role="switch" aria-checked={hidden} onClick={() => onHidden(!hidden)} className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-tint">
                  Hide my amounts <span className="text-sm text-muted">{hidden ? "On" : "Off"}</span>
                </button>
                <a href="#about" className="flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-[15px] hover:bg-tint">
                  About the data
                </a>
              </div>
            </details>
          </div>
        </div>
      </header>

      {/* Phones: a floating glass tab bar at the bottom, like an app. */}
      <nav aria-label="Sections" className="glass fixed inset-x-3 z-40 mx-auto flex max-w-md justify-between rounded-[28px] border border-hairline p-1.5 shadow-[0_14px_36px_-14px_rgba(15,31,25,0.45)] md:hidden" style={{ bottom: "calc(10px + env(safe-area-inset-bottom))" }}>
        {main.map((t) => {
          const active = t.id === tab;
          return (
            <a
              key={t.id}
              href={`#${t.id}`}
              aria-current={active ? "page" : undefined}
              className={`flex flex-1 flex-col items-center gap-0.5 rounded-[22px] py-2 text-[11px] font-medium transition-all active:scale-95 ${active ? "bg-pine text-pine-ink" : "text-muted"}`}
            >
              <Icon id={t.id} />
              {t.id === "overview" ? "Today" : t.label}
            </a>
          );
        })}
      </nav>
    </>
  );
}
