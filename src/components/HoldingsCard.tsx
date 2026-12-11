"use client";

import { GRAMS_PER_TROY_OUNCE, KARATS, type Currency, type Unit } from "@/lib/constants";
import { money, pct, signedMoney } from "@/lib/format";
import { useLocalStorage } from "@/hooks/useLocalStorage";

interface Holding {
  weight: string;
  weightUnit: Unit;
  karat: number;
  cost: string;
  costCurrency: Currency;
}

const EMPTY: Holding = { weight: "", weightUnit: "gram", karat: 24, cost: "", costCurrency: "BHD" };

export default function HoldingsCard({
  usdPerOz,
  bhdPerUsd,
  currency,
  isDemo,
}: {
  usdPerOz: number | null;
  bhdPerUsd: number;
  currency: Currency;
  isDemo: boolean;
}) {
  const [h, setH] = useLocalStorage<Holding>("gro.holding.v1", EMPTY);
  const update = (patch: Partial<Holding>) => setH({ ...h, ...patch });

  const weight = Number(h.weight);
  const grams = Number.isFinite(weight) && weight > 0 ? (h.weightUnit === "gram" ? weight : weight * GRAMS_PER_TROY_OUNCE) : 0;
  const fineGrams = (grams * h.karat) / 24;
  const fx = (c: Currency) => (c === "BHD" ? bhdPerUsd : 1);
  const value = usdPerOz !== null && grams > 0 ? (fineGrams / GRAMS_PER_TROY_OUNCE) * usdPerOz * fx(currency) : null;
  const costNum = Number(h.cost);
  const costInDisplay = Number.isFinite(costNum) && costNum > 0 ? (costNum / fx(h.costCurrency)) * fx(currency) : null;
  const pnl = value !== null && costInDisplay !== null ? value - costInDisplay : null;
  const pnlPct = pnl !== null && costInDisplay ? (pnl / costInDisplay) * 100 : null;

  const input =
    "num w-full rounded-lg border border-hairline bg-white px-2.5 py-1.5 text-sm text-ink placeholder:text-[#94a3b8] focus:border-primary focus:outline-none";
  const select = "rounded-lg border border-hairline bg-white px-2 py-1.5 text-sm text-ink focus:border-primary focus:outline-none";

  return (
    <section className="card p-5" aria-labelledby="holdings-title">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="holdings-title" className="text-sm font-semibold text-ink">
          My holdings
        </h2>
        <span className="text-xs text-muted">Saved only in this browser</span>
      </div>
      <div className="mt-3 grid grid-cols-[1fr_auto_auto] gap-2">
        <label className="sr-only" htmlFor="h-weight">
          Weight
        </label>
        <input
          id="h-weight"
          inputMode="decimal"
          placeholder="Weight"
          className={input}
          value={h.weight}
          onChange={(e) => update({ weight: e.target.value.replace(/[^0-9.]/g, "") })}
        />
        <select aria-label="Weight unit" className={select} value={h.weightUnit} onChange={(e) => update({ weightUnit: e.target.value as Unit })}>
          <option value="gram">g</option>
          <option value="troy_ounce">oz t</option>
        </select>
        <select aria-label="Karat" className={select} value={h.karat} onChange={(e) => update({ karat: Number(e.target.value) })}>
          {KARATS.map((k) => (
            <option key={k} value={k}>
              {k}K
            </option>
          ))}
        </select>
        <label className="sr-only" htmlFor="h-cost">
          Total cost paid
        </label>
        <input
          id="h-cost"
          inputMode="decimal"
          placeholder="Total cost paid (optional)"
          className={`${input} col-span-2`}
          value={h.cost}
          onChange={(e) => update({ cost: e.target.value.replace(/[^0-9.]/g, "") })}
        />
        <select aria-label="Cost currency" className={select} value={h.costCurrency} onChange={(e) => update({ costCurrency: e.target.value as Currency })}>
          <option value="BHD">BHD</option>
          <option value="USD">USD</option>
        </select>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-hairline pt-3">
        <div>
          <dt className="text-[11px] font-medium tracking-wide text-muted uppercase">Gold content value</dt>
          <dd className="num mt-0.5 text-lg font-semibold text-ink">{value === null ? "n/a" : money(value, currency)}</dd>
          {grams > 0 && <dd className="num text-xs text-muted">{fineGrams.toFixed(2)} g fine gold</dd>}
        </div>
        <div>
          <dt className="text-[11px] font-medium tracking-wide text-muted uppercase">Gain / loss</dt>
          <dd className={`num mt-0.5 text-lg font-semibold ${pnl === null ? "text-ink" : pnl >= 0 ? "text-up" : "text-down"}`}>
            {pnl === null ? "n/a" : signedMoney(pnl, currency)}
          </dd>
          {pnlPct !== null && <dd className="num text-xs text-muted">{pct(pnlPct)} vs cost</dd>}
        </div>
      </dl>
      {isDemo && value !== null && <p className="mt-2 text-xs text-[#6d28d9]">Uses a sample price in Demo Mode.</p>}
    </section>
  );
}
