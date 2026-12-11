"use client";

import type { Currency, Unit } from "@/lib/constants";
import type { DataStatus } from "@/lib/types";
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
  return (
    <header className="sticky top-0 z-30 border-b border-hairline bg-white/80 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-[#f59e0b] to-[#b45309] text-xs font-bold text-white">
            Au
          </span>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold tracking-tight text-ink">Gold Research Observatory</h1>
            <p className="hidden truncate text-xs text-muted sm:block">Prices, macro drivers and news for gold, in one place</p>
          </div>
          {status && <StatusBadge status={status} title={statusTitle} size="md" />}
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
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
