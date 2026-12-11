"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { GRAMS_PER_TROY_OUNCE, KARATS, type Currency, type Unit } from "@/lib/constants";
import { money, num, pct, shortDate, signedMoney, unitLabel } from "@/lib/format";
import { calcLot, makePriceLookup, sanitizeLots, summarize, type Lot, type LotCalc } from "@/lib/portfolio";
import type { Observation } from "@/lib/types";
import type { PortfolioStore } from "@/hooks/usePortfolio";

const field =
  "num w-full rounded-lg border border-hairline bg-white px-3 py-2 text-sm text-ink placeholder:text-[#94a3b8] focus:border-primary focus:outline-none";
const selectCls = "rounded-lg border border-hairline bg-white px-2 py-2 text-sm text-ink focus:border-primary focus:outline-none";

function plColor(v: number | null) {
  if (v === null || Math.abs(v) < 1e-9) return "text-ink";
  return v > 0 ? "text-up" : "text-down";
}

function weightText(l: Lot) {
  return l.unit === "gram" ? `${num(l.weight, l.weight % 1 ? 2 : 0)} g` : `${num(l.weight, 3)} oz`;
}

function daysText(d: number) {
  if (d === 0) return "today";
  if (d < 60) return `${d} day${d === 1 ? "" : "s"} ago`;
  if (d < 730) return `${Math.round(d / 30.4)} months ago`;
  return `${(d / 365.25).toFixed(1)} years ago`;
}

function Tile({ label, value, sub, tone = "text-ink" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-canvas px-3 py-3 sm:px-4">
      <p className="text-xs text-muted">{label}</p>
      <p className={`num mt-0.5 truncate text-base font-semibold tracking-tight sm:text-2xl ${tone}`} title={value}>
        {value}
      </p>
      {sub && <p className="num mt-0.5 text-xs text-muted">{sub}</p>}
    </div>
  );
}

function AddForm({
  today,
  currency,
  onAdd,
  onCancel,
}: {
  today: string;
  currency: Currency;
  onAdd: (lot: Omit<Lot, "id">) => void;
  onCancel: (() => void) | null;
}) {
  const [date, setDate] = useState(today);
  const [weight, setWeight] = useState("");
  const [unit, setUnit] = useState<Unit>("gram");
  const [karat, setKarat] = useState(21);
  const [paid, setPaid] = useState("");
  const [paidCurrency, setPaidCurrency] = useState<Currency>(currency);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const w = Number(weight);
    const p = paid.trim() === "" ? null : Number(paid);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || date < "1970-01-01") return setError("Pick a purchase date up to today.");
    if (!(w > 0)) return setError("Enter the weight, for example 10.");
    if (p !== null && !(p > 0)) return setError("Price paid must be a positive number, or leave it empty.");
    onAdd({ date, weight: w, unit, karat, paid: p, paidCurrency, note: note.trim() });
    setWeight("");
    setPaid("");
    setNote("");
    setError(null);
  };

  return (
    <form onSubmit={submit} className="rounded-xl border border-hairline p-4" aria-label="Add a purchase">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[150px_minmax(0,1fr)_96px_minmax(0,1.3fr)_minmax(0,1.3fr)_auto] lg:items-end">
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Date bought</span>
          <input type="date" required value={date} max={today} min="1970-01-01" onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
        <div>
          <span className="mb-1 block text-xs text-muted" id="w-label">
            Weight
          </span>
          <div className="flex gap-1.5">
            <input
              aria-labelledby="w-label"
              inputMode="decimal"
              placeholder="10"
              value={weight}
              onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))}
              className={field}
            />
            <select aria-label="Weight unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={selectCls}>
              <option value="gram">g</option>
              <option value="troy_ounce">oz</option>
            </select>
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">Karat</span>
          <select value={karat} onChange={(e) => setKarat(Number(e.target.value))} className={`${selectCls} w-full`}>
            {KARATS.map((k) => (
              <option key={k} value={k}>
                {k}K
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className="mb-1 block text-xs text-muted" id="p-label">
            Total price paid <span className="text-[#94a3b8]">(optional)</span>
          </span>
          <div className="flex gap-1.5">
            <input
              aria-labelledby="p-label"
              inputMode="decimal"
              placeholder="380"
              value={paid}
              onChange={(e) => setPaid(e.target.value.replace(/[^0-9.]/g, ""))}
              className={field}
            />
            <select aria-label="Currency paid" value={paidCurrency} onChange={(e) => setPaidCurrency(e.target.value as Currency)} className={selectCls}>
              <option value="BHD">BHD</option>
              <option value="USD">USD</option>
            </select>
          </div>
        </div>
        <label className="block">
          <span className="mb-1 block text-xs text-muted">
            Note <span className="text-[#94a3b8]">(optional)</span>
          </span>
          <input value={note} maxLength={80} placeholder="Bracelet, coin, bar..." onChange={(e) => setNote(e.target.value)} className={field} />
        </label>
        <div className="flex gap-2">
          <button type="submit" className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-[#1e40af]">
            Add
          </button>
          {onCancel && (
            <button type="button" onClick={onCancel} className="rounded-lg px-3 py-2 text-sm font-medium text-muted hover:text-ink">
              Cancel
            </button>
          )}
        </div>
      </div>
      <p className={`mt-2 text-xs ${error ? "text-down" : "text-muted"}`} role={error ? "alert" : undefined}>
        {error ?? "No price? Leave it empty and the gold market price on that date is used instead."}
      </p>
    </form>
  );
}

export default function Portfolio({
  store,
  spotUsdOz,
  spotDemo,
  bhdPerUsd,
  currency,
  unit,
  history,
  historyDemo,
  today,
}: {
  store: PortfolioStore;
  /** Current gold price, or null when unavailable. */
  spotUsdOz: number | null;
  spotDemo: boolean;
  bhdPerUsd: number;
  currency: Currency;
  unit: Unit;
  /** Daily gold closes in USD per troy ounce. */
  history: Observation[] | null;
  historyDemo: boolean;
  today: string;
}) {
  const { lots } = store;
  const [formOpen, setFormOpen] = useState(false);
  const [removed, setRemoved] = useState<Lot | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Never value anyone's gold with simulated prices.
  const realSpot = spotDemo ? null : spotUsdOz;
  const realHistory = historyDemo ? null : history;

  const calcs = useMemo(() => {
    const priceOn = makePriceLookup(realHistory);
    return lots.map((l) => calcLot(l, { spotUsdOz: realSpot, bhdPerUsd, currency, priceOn, today }));
  }, [lots, realSpot, realHistory, bhdPerUsd, currency, today]);
  const s = summarize(calcs);

  const perUnit = unit === "gram" ? 1 : GRAMS_PER_TROY_OUNCE;
  const ul = unitLabel(unit, true);
  const nowPerUnit = realSpot === null ? null : (realSpot / GRAMS_PER_TROY_OUNCE) * (currency === "BHD" ? bhdPerUsd : 1) * perUnit;
  const breakEven = s.breakEvenPerGram === null ? null : s.breakEvenPerGram * perUnit;
  const vsBreakEven = breakEven && nowPerUnit !== null ? ((nowPerUnit - breakEven) / breakEven) * 100 : null;
  const showForm = formOpen || lots.length === 0;
  const anyMarketCost = calcs.some((c) => c.costSource === "market");

  const remove = (lot: Lot) => {
    store.remove(lot.id);
    setRemoved(lot);
    setMessage(null);
  };

  const exportFile = () => {
    const body = JSON.stringify({ app: "gold-research-observatory", version: 1, exportedAt: new Date().toISOString(), lots }, null, 2);
    const url = URL.createObjectURL(new Blob([body], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `my-gold-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      const list = sanitizeLots(Array.isArray(parsed) ? parsed : (parsed as { lots?: unknown })?.lots);
      const added = store.merge(list);
      setRemoved(null);
      setMessage(list.length ? `Imported ${added} purchase${added === 1 ? "" : "s"}.` : "No purchases found in that file.");
    } catch {
      setRemoved(null);
      setMessage("That file could not be read. Pick a backup saved from this page.");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const priceThenNow = (c: LotCalc) =>
    c.pricePerGramThen === null || c.pricePerGramNow === null
      ? null
      : `${money(c.pricePerGramThen * perUnit, currency)} → ${money(c.pricePerGramNow * perUnit, currency)}`;

  const paidCell = (c: LotCalc) =>
    c.costSource === "paid" ? (
      <>
        <span className="font-medium whitespace-nowrap text-ink">{money(c.cost, currency)}</span>
        {c.premiumPct !== null && (
          <span className="block text-xs text-muted" title="How much more than the gold content was worth on that day (making charges, VAT, premiums)">
            {pct(c.premiumPct, 0)} vs gold value
          </span>
        )}
      </>
    ) : c.costSource === "market" ? (
      <>
        <span className="font-medium whitespace-nowrap text-ink" title="No price entered: gold market value on that day">
          ≈ {money(c.cost, currency)}
        </span>
        <span className="block text-xs text-muted">market price</span>
      </>
    ) : (
      <span className="text-muted">Not entered</span>
    );

  return (
    <section className="card flex h-full flex-col p-4 sm:p-6" aria-labelledby="portfolio-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="portfolio-title" className="text-base font-semibold text-ink">
            My gold
          </h2>
          <p className="text-xs text-muted">What you bought, what it is worth today, and your profit or loss. Saved only in this browser.</p>
        </div>
        <div className="flex items-center gap-1">
          {lots.length > 0 && (
            <button type="button" onClick={exportFile} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-canvas hover:text-ink">
              Export
            </button>
          )}
          <button type="button" onClick={() => fileRef.current?.click()} className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-muted hover:bg-canvas hover:text-ink">
            Import
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
          {lots.length > 0 && !showForm && (
            <button
              type="button"
              onClick={() => setFormOpen(true)}
              className="ml-1 rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-white hover:bg-[#1e40af]"
            >
              + Add purchase
            </button>
          )}
        </div>
      </div>

      {lots.length === 0 ? (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-hidden="true">
          {["Worth today", "You paid", "Profit / loss", `Break-even (24K per ${ul})`].map((l) => (
            <Tile key={l} label={l} value="—" />
          ))}
        </div>
      ) : (
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Tile
            label="Worth today"
            value={money(s.valueNow, currency)}
            sub={`${num(s.grams, 2)} g total · ${num(s.fineGrams, 2)} g pure`}
          />
          <Tile
            label="You paid"
            value={money(s.cost, currency)}
            sub={`${s.count} purchase${s.count === 1 ? "" : "s"}${s.missingCost ? ` · ${s.missingCost} without a price` : ""}`}
          />
          <Tile
            label="Profit / loss"
            value={s.valueNow === null || s.count === s.missingCost ? "n/a" : signedMoney(s.pnl, currency)}
            sub={s.pnlPct !== null && s.valueNow !== null ? pct(s.pnlPct, 1) : undefined}
            tone={s.valueNow === null ? "text-ink" : plColor(s.pnl)}
          />
          <Tile
            label={`Break-even (24K per ${ul})`}
            value={money(breakEven, currency)}
            sub={
              vsBreakEven === null
                ? undefined
                : `Gold is ${Math.abs(vsBreakEven) < 0.05 ? "at" : `${pct(Math.abs(vsBreakEven), 1).replace("+", "")} ${vsBreakEven > 0 ? "above" : "below"}`} it`
            }
          />
        </div>
      )}

      {showForm && (
        <div className="mt-4">
          {lots.length === 0 && (
            <p className="mb-3 text-sm text-[#334155]">
              Add a purchase to see its value today. Example: 10 g of 21K bought on 23 May for BHD 380.
            </p>
          )}
          <AddForm
            today={today}
            currency={currency}
            onAdd={(l) => {
              store.add(l);
              setFormOpen(false);
              setRemoved(null);
            }}
            onCancel={lots.length ? () => setFormOpen(false) : null}
          />
        </div>
      )}

      {(removed || message) && (
        <p className="mt-3 text-xs text-muted" role="status">
          {removed ? (
            <>
              Removed the purchase from {shortDate(removed.date)}.{" "}
              <button
                type="button"
                className="font-medium text-primary hover:underline"
                onClick={() => {
                  store.restore(removed);
                  setRemoved(null);
                }}
              >
                Undo
              </button>
            </>
          ) : (
            message
          )}
        </p>
      )}

      {lots.length > 0 && (
        <>
          {/* Table on wider screens */}
          <div className="mt-4 hidden overflow-x-auto md:block">
            <table className="num w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted">
                  <th className="pr-3 pb-2 font-normal">Bought</th>
                  <th className="pr-3 pb-2 font-normal">Item</th>
                  <th className="pr-3 pb-2 text-right font-normal">Paid</th>
                  <th className="pr-3 pb-2 text-right font-normal">
                    Gold price then → now <span className="text-[#94a3b8]">(24K/{ul})</span>
                  </th>
                  <th className="pr-3 pb-2 text-right font-normal">Worth today</th>
                  <th className="pr-3 pb-2 text-right font-normal">Profit / loss</th>
                  <th className="pb-2">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {calcs.map((c) => (
                  <tr key={c.lot.id} className="border-t border-hairline align-top">
                    <td className="py-2.5 pr-3">
                      <span className="font-medium text-ink">{shortDate(c.lot.date)}</span>
                      <span className="block text-xs text-muted">{daysText(c.daysHeld)}</span>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="font-medium text-ink">
                        {weightText(c.lot)} · {c.lot.karat}K
                      </span>
                      {c.lot.note && <span className="block max-w-[220px] truncate text-xs text-muted">{c.lot.note}</span>}
                    </td>
                    <td className="py-2.5 pr-3 text-right">{paidCell(c)}</td>
                    <td className="py-2.5 pr-3 text-right">
                      {priceThenNow(c) ? (
                        <>
                          <span className="text-ink">{priceThenNow(c)}</span>
                          <span className={`block text-xs ${plColor(c.goldChangePct)}`}>{pct(c.goldChangePct, 1)}</span>
                        </>
                      ) : (
                        <span className="text-muted" title="No gold price history for this date">
                          n/a
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-medium text-ink">{money(c.valueNow, currency)}</td>
                    <td className={`py-2.5 pr-3 text-right font-semibold ${plColor(c.pnl)}`}>
                      {c.pnl === null ? <span className="font-normal text-muted">n/a</span> : signedMoney(c.pnl, currency)}
                      {c.pnlPct !== null && <span className="block text-xs font-normal">{pct(c.pnlPct, 1)}</span>}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => remove(c.lot)}
                        aria-label={`Remove the purchase from ${shortDate(c.lot.date)}`}
                        className="rounded-md px-1.5 py-0.5 text-lg leading-none text-[#94a3b8] hover:bg-[#fef2f2] hover:text-down"
                      >
                        ×
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards on phones */}
          <ul className="num mt-4 space-y-3 md:hidden">
            {calcs.map((c) => (
              <li key={c.lot.id} className="rounded-xl border border-hairline p-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {weightText(c.lot)} · {c.lot.karat}K{c.lot.note ? ` · ${c.lot.note}` : ""}
                    </p>
                    <p className="text-xs text-muted">
                      {shortDate(c.lot.date)} · {daysText(c.daysHeld)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(c.lot)}
                    aria-label={`Remove the purchase from ${shortDate(c.lot.date)}`}
                    className="rounded-md px-1.5 text-lg leading-none text-[#94a3b8] hover:text-down"
                  >
                    ×
                  </button>
                </div>
                <dl className="mt-2 grid grid-cols-3 gap-2 text-[13px]">
                  <div>
                    <dt className="text-xs text-muted">Paid</dt>
                    <dd>{paidCell(c)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Worth today</dt>
                    <dd className="font-medium text-ink">{money(c.valueNow, currency)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Profit / loss</dt>
                    <dd className={`font-semibold ${plColor(c.pnl)}`}>
                      {c.pnl === null ? "n/a" : signedMoney(c.pnl, currency)}
                      {c.pnlPct !== null && <span className="block text-xs font-normal">{pct(c.pnlPct, 1)}</span>}
                    </dd>
                  </div>
                </dl>
                {priceThenNow(c) && (
                  <p className="mt-2 text-xs text-muted">
                    Gold price (24K/{ul}): {priceThenNow(c)} ({pct(c.goldChangePct, 1)})
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="mt-auto space-y-1 pt-4 text-xs text-muted">
        {spotDemo && <p className="text-[#6d28d9]">The gold price is in Demo Mode, so today&apos;s values are not shown.</p>}
        {lots.length > 0 && s.missingCost > 0 && (
          <p className="text-[#92400e]">
            {s.missingCost === 1 ? "One purchase has" : `${s.missingCost} purchases have`} no price paid and no market price for
            that date{historyDemo ? " (gold history is in Demo Mode)" : ""}, so {s.missingCost === 1 ? "it is" : "they are"} left out
            of profit and loss. Add the price you paid to include {s.missingCost === 1 ? "it" : "them"}.
          </p>
        )}
        {anyMarketCost && <p>≈ means no price was entered, so the gold market value on that day is used as the cost.</p>}
        <p>Values count the gold content only (karat / 24). Shops add making charges, so selling usually pays less.</p>
      </div>
    </section>
  );
}
