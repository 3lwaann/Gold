"use client";

import type { Currency, Unit } from "@/lib/constants";
import type { DataStatus } from "@/lib/types";
import { WRAP } from "@/lib/ui";
import { useNow } from "@/hooks/useNow";
import Logo from "./Logo";
import Segmented from "./Segmented";
import StatusBadge from "./StatusBadge";

export default function TopBar({
  status,
  statusTitle,
  currency,
  unit,
  onCurrency,
  onUnit,
}: {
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
    <header className="z-30 border-b border-hairline bg-white/85 backdrop-blur-md md:sticky md:top-0">
      <div className={`${WRAP} flex flex-wrap items-center gap-x-6 gap-y-2 py-3`}>
        <div className="flex min-w-0 items-center gap-3">
          <Logo />
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-ink">Gold Research Observatory</h1>
            <p className="num truncate text-xs text-muted">
              <time dateTime={now.toISOString()}>
                {date} · {time}
              </time>
            </p>
          </div>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2 sm:gap-3">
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
    </header>
  );
}
