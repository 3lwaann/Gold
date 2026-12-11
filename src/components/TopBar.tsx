"use client";

import type { Currency, Unit } from "@/lib/constants";
import type { DataStatus } from "@/lib/types";
import { WRAP } from "@/lib/ui";
import { useNow } from "@/hooks/useNow";
import { TABS, type TabId } from "@/hooks/useTab";
import Logo from "./Logo";
import Segmented from "./Segmented";
import StatusBadge from "./StatusBadge";

export default function TopBar({
  tab,
  status,
  statusTitle,
  currency,
  unit,
  onCurrency,
  onUnit,
}: {
  tab: TabId;
  status: DataStatus | null;
  statusTitle: string;
  currency: Currency;
  unit: Unit;
  onCurrency: (c: Currency) => void;
  onUnit: (u: Unit) => void;
}) {
  const now = new Date(useNow(15_000));
  const date = now.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });

  return (
    <header className="z-30 border-b border-hairline bg-white md:sticky md:top-0">
      <div className={`${WRAP} flex flex-wrap items-center gap-x-6 gap-y-3 pt-4 pb-3`}>
        <div className="flex min-w-0 items-center gap-3">
          <Logo />
          <div className="min-w-0">
            <h1 className="truncate text-base font-semibold tracking-tight text-ink">Gold Research Observatory</h1>
            <p className="truncate text-sm text-muted">
              <time dateTime={now.toISOString()}>
                {date} · {time}
              </time>
            </p>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-3">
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
              { value: "troy_ounce", label: "Troy Ounce" },
              { value: "gram", label: "Gram", title: "1 troy oz = 31.1034768 g" },
            ]}
          />
        </div>
      </div>
      <nav aria-label="Sections" className={`${WRAP} -mb-px flex gap-1 overflow-x-auto`}>
        {TABS.map((t) => {
          const active = t.id === tab;
          return (
            <a
              key={t.id}
              href={`#${t.id}`}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 border-b-2 px-2.5 py-2.5 text-[15px] font-medium whitespace-nowrap transition-colors sm:px-3 ${
                active ? "border-[#b45309] text-ink" : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {t.short ? (
                <>
                  <span className="sm:hidden">{t.short}</span>
                  <span className="hidden sm:inline">{t.label}</span>
                </>
              ) : (
                t.label
              )}
            </a>
          );
        })}
      </nav>
    </header>
  );
}
