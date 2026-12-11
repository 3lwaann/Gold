"use client";

import { useRef, useState, type FormEvent } from "react";
import { GRAMS_PER_TROY_OUNCE, KARATS, type Currency, type Unit } from "@/lib/constants";
import { money, num, pct, shortDate, signedMoney, unitLabel } from "@/lib/format";
import { sanitizeLots, type Lot, type LotCalc, type PortfolioSummary } from "@/lib/portfolio";
import type { PortfolioStore } from "@/hooks/usePortfolio";

const field =
  "num w-full rounded-lg border border-[#cbd5e1] bg-white px-3 py-2.5 text-[15px] text-ink placeholder:text-[#94a3b8] focus:border-primary focus:outline-none";
const selectCls = "rounded-lg border border-[#cbd5e1] bg-white px-2.5 py-2.5 text-[15px] text-ink focus:border-primary focus:outline-none";
const labelCls = "mb-1.5 block text-sm font-medium text-soft";

function plColor(v: number | null) {
  if (v === null || Math.abs(v) < 1e-9) return "text-ink";
  return v > 0 ? "text-up" : "text-down";
}

function weightText(l: Lot) {
  return l.unit === "gram" ? `${num(l.weight, l.weight % 1 ? 2 : 0)} g` : `${num(l.weight, 3)} oz`;
}

function heldText(d: number) {
  if (d === 0) return "Bought today";
  if (d < 60) return `Held ${d} day${d === 1 ? "" : "s"}`;
  if (d < 730) return `Held ${Math.round(d / 30.4)} months`;
  return `Held ${(d / 365.25).toFixed(1)} years`;
}

function Stat({ label, value, sub, tone = "text-ink" }: { label: string; value: string; sub?: string; tone?: string }) {
  return (
    <div className="card min-w-0 p-4 sm:p-5">
      <p className="text-[15px] text-muted">{label}</p>
      <p className={`mt-1 truncate text-2xl font-semibold tracking-tight sm:text-[28px] ${tone}`} title={value}>
        {value}
      </p>
      {sub && <p className="num mt-1 text-sm text-muted">{sub}</p>}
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
    <form onSubmit={submit} className="card p-6" aria-labelledby="add-title">
      <h3 id="add-title" className="text-[17px] font-semibold text-ink">
        Add a purchase
      </h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[170px_minmax(0,1fr)_110px_minmax(0,1.2fr)_minmax(0,1.4fr)]">
        <label className="block">
          <span className={labelCls}>Date bought</span>
          <input type="date" required value={date} max={today} min="1970-01-01" onChange={(e) => setDate(e.target.value)} className={field} />
        </label>
        <div>
          <span className={labelCls} id="w-label">
            Weight
          </span>
          <div className="flex gap-2">
            <input
              aria-labelledby="w-label"
              inputMode="decimal"
              placeholder="10"
              value={weight}
              onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))}
              className={field}
            />
            <select aria-label="Weight unit" value={unit} onChange={(e) => setUnit(e.target.value as Unit)} className={selectCls}>
              <option value="gram">grams</option>
              <option value="troy_ounce">oz</option>
            </select>
          </div>
        </div>
        <label className="block">
          <span className={labelCls}>Karat</span>
          <select value={karat} onChange={(e) => setKarat(Number(e.target.value))} className={`${selectCls} w-full`}>
            {KARATS.map((k) => (
              <option key={k} value={k}>
                {k}K
              </option>
            ))}
          </select>
        </label>
        <div>
          <span className={labelCls} id="p-label">
            Total price paid <span className="font-normal text-muted">(optional)</span>
          </span>
          <div className="flex gap-2">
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
          <span className={labelCls}>
            Note <span className="font-normal text-muted">(optional)</span>
          </span>
          <input value={note} maxLength={80} placeholder="Bracelet, coin, bar..." onChange={(e) => setNote(e.target.value)} className={field} />
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className="rounded-lg bg-primary px-5 py-2.5 text-[15px] font-medium text-white hover:bg-[#1e40af]">
          Add purchase
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2.5 text-[15px] font-medium text-soft hover:bg-canvas">
            Cancel
          </button>
        )}
        <p className={`text-sm ${error ? "text-down" : "text-muted"}`} role={error ? "alert" : undefined}>
          {error ?? "No receipt? Leave the price empty and we use the gold market price on that date."}
        </p>
      </div>
    </form>
  );
}

export default function Portfolio({
  store,
  calcs,
  summary: s,
  nowUsdOz,
  spotDemo,
  historyDemo,
  bhdPerUsd,
  currency,
  unit,
  today,
}: {
  store: PortfolioStore;
  calcs: LotCalc[];
  summary: PortfolioSummary;
  /** Real current gold price, or null when only simulated data is available. */
  nowUsdOz: number | null;
  spotDemo: boolean;
  historyDemo: boolean;
  bhdPerUsd: number;
  currency: Currency;
  unit: Unit;
  today: string;
}) {
  const { lots } = store;
  const [formOpen, setFormOpen] = useState(false);
  const [removed, setRemoved] = useState<Lot | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const perUnit = unit === "gram" ? 1 : GRAMS_PER_TROY_OUNCE;
  const ul = unitLabel(unit, true);
  const digits = currency === "BHD" ? 3 : 2;
  const nowPerUnit = nowUsdOz === null ? null : (nowUsdOz / GRAMS_PER_TROY_OUNCE) * (currency === "BHD" ? bhdPerUsd : 1) * perUnit;
  const breakEven = s.breakEvenPerGram === null ? null : s.breakEvenPerGram * perUnit;
  const vsBreakEven = breakEven && nowPerUnit !== null ? ((nowPerUnit - breakEven) / breakEven) * 100 : null;
  const showForm = formOpen || lots.length === 0;
  const anyMarketCost = calcs.some((c) => c.costSource === "market");
  const hasPnl = s.valueNow !== null && s.count > s.missingCost;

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

  const thenNow = (c: LotCalc) =>
    c.pricePerGramThen === null || c.pricePerGramNow === null
      ? null
      : `${num(c.pricePerGramThen * perUnit, digits)} → ${num(c.pricePerGramNow * perUnit, digits)}`;

  const premium = (c: LotCalc) =>
    c.premiumPct === null ? null : `${num(Math.abs(c.premiumPct), 0)}% ${c.premiumPct >= 0 ? "above" : "below"} gold value`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-ink">My gold</h2>
          <p className="mt-1 text-[15px] text-soft">What you bought, what it is worth today, and your profit or loss.</p>
          <p className="text-sm text-muted">Saved only in this browser. Use Export to keep a backup.</p>
        </div>
        <div className="flex items-center gap-2">
          {lots.length > 0 && (
            <button type="button" onClick={exportFile} className="rounded-lg border border-hairline bg-white px-3.5 py-2 text-sm font-medium text-soft hover:bg-canvas">
              Export
            </button>
          )}
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="rounded-lg border border-hairline bg-white px-3.5 py-2 text-sm font-medium text-soft hover:bg-canvas"
          >
            Import
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
          {lots.length > 0 && !showForm && (
            <button type="button" onClick={() => setFormOpen(true)} className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-[#1e40af]">
              + Add purchase
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 xl:grid-cols-4">
        <Stat
          label="Worth today"
          value={lots.length ? money(s.valueNow, currency) : "—"}
          sub={lots.length ? `${num(s.grams, 2)} g, of which ${num(s.fineGrams, 2)} g is pure gold` : undefined}
        />
        <Stat
          label="You paid"
          value={lots.length ? money(s.cost, currency) : "—"}
          sub={lots.length ? `${s.count} purchase${s.count === 1 ? "" : "s"}${s.missingCost ? `, ${s.missingCost} without a price` : ""}` : undefined}
        />
        <Stat
          label="Profit / loss"
          value={!lots.length ? "—" : hasPnl ? signedMoney(s.pnl, currency) : "n/a"}
          sub={hasPnl && s.pnlPct !== null ? pct(s.pnlPct, 1) : undefined}
          tone={hasPnl ? plColor(s.pnl) : "text-ink"}
        />
        <Stat
          label={`Break-even gold price (24K, per ${ul})`}
          value={lots.length ? money(breakEven, currency) : "—"}
          sub={
            vsBreakEven === null
              ? undefined
              : Math.abs(vsBreakEven) < 0.05
                ? "Gold is at your break-even"
                : `Gold is ${num(Math.abs(vsBreakEven), 1)}% ${vsBreakEven > 0 ? "above" : "below"} it`
          }
        />
      </div>

      {showForm && (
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
      )}

      {(removed || message) && (
        <p className="text-[15px] text-soft" role="status">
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
        <section className="card overflow-hidden" aria-labelledby="lots-title">
          <h3 id="lots-title" className="px-6 pt-5 text-[17px] font-semibold text-ink">
            Your purchases
          </h3>

          {/* Table on wider screens */}
          <div className="mt-3 hidden overflow-x-auto md:block">
            <table className="num w-full text-[15px]">
              <thead>
                <tr className="border-b border-hairline text-left text-sm text-muted">
                  <th className="py-2.5 pr-4 pl-6 font-normal">Bought</th>
                  <th className="py-2.5 pr-4 font-normal">Item</th>
                  <th className="py-2.5 pr-4 text-right font-normal">Price paid</th>
                  <th className="py-2.5 pr-4 text-right font-normal">
                    Gold price then → now
                    <span className="block text-xs">
                      {currency} per {ul}, 24K
                    </span>
                  </th>
                  <th className="py-2.5 pr-4 text-right font-normal">Worth today</th>
                  <th className="py-2.5 pr-4 text-right font-normal">Profit / loss</th>
                  <th className="py-2.5 pr-6">
                    <span className="sr-only">Remove</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {calcs.map((c) => (
                  <tr key={c.lot.id} className="border-b border-hairline align-top last:border-b-0 hover:bg-[#fafbfc]">
                    <td className="py-3.5 pr-4 pl-6">
                      <span className="font-medium text-ink">{shortDate(c.lot.date)}</span>
                      <span className="block text-sm text-muted">{heldText(c.daysHeld)}</span>
                    </td>
                    <td className="py-3.5 pr-4">
                      <span className="font-medium text-ink">
                        {weightText(c.lot)} of {c.lot.karat}K
                      </span>
                      {c.lot.note && <span className="block max-w-[260px] truncate text-sm text-muted">{c.lot.note}</span>}
                    </td>
                    <td className="py-3.5 pr-4 text-right">
                      {c.costSource === "paid" ? (
                        <>
                          <span className="font-medium text-ink">{money(c.cost, currency)}</span>
                          {premium(c) && <span className="block text-sm text-muted">{premium(c)}</span>}
                        </>
                      ) : c.costSource === "market" ? (
                        <>
                          <span className="font-medium text-ink">≈ {money(c.cost, currency)}</span>
                          <span className="block text-sm text-muted">market price that day</span>
                        </>
                      ) : (
                        <span className="text-muted">Not entered</span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-right">
                      {thenNow(c) ? (
                        <>
                          <span className="text-ink">{thenNow(c)}</span>
                          <span className={`block text-sm ${plColor(c.goldChangePct)}`}>{pct(c.goldChangePct, 1)}</span>
                        </>
                      ) : (
                        <span className="text-muted" title="No gold price history for this date">
                          n/a
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 pr-4 text-right font-medium text-ink">{money(c.valueNow, currency)}</td>
                    <td className={`py-3.5 pr-4 text-right font-semibold ${plColor(c.pnl)}`}>
                      {c.pnl === null ? <span className="font-normal text-muted">n/a</span> : signedMoney(c.pnl, currency)}
                      {c.pnlPct !== null && <span className="block text-sm font-normal">{pct(c.pnlPct, 1)}</span>}
                    </td>
                    <td className="py-3 pr-6 text-right">
                      <button
                        type="button"
                        onClick={() => remove(c.lot)}
                        aria-label={`Remove the purchase from ${shortDate(c.lot.date)}`}
                        className="rounded-md px-2 py-1 text-sm text-muted hover:bg-[#fef2f2] hover:text-down"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Cards on phones */}
          <ul className="num mt-3 md:hidden">
            {calcs.map((c) => (
              <li key={c.lot.id} className="border-t border-hairline px-6 py-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-ink">
                      {weightText(c.lot)} of {c.lot.karat}K{c.lot.note ? ` · ${c.lot.note}` : ""}
                    </p>
                    <p className="text-sm text-muted">
                      {shortDate(c.lot.date)} · {heldText(c.daysHeld)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => remove(c.lot)}
                    aria-label={`Remove the purchase from ${shortDate(c.lot.date)}`}
                    className="shrink-0 text-sm text-muted hover:text-down"
                  >
                    Remove
                  </button>
                </div>
                <dl className="mt-3 space-y-1.5 text-[15px]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-soft">Price paid</dt>
                    <dd className="font-medium text-ink">
                      {c.cost === null ? "Not entered" : `${c.costSource === "market" ? "≈ " : ""}${money(c.cost, currency)}`}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-soft">Worth today</dt>
                    <dd className="font-medium text-ink">{money(c.valueNow, currency)}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-soft">Profit / loss</dt>
                    <dd className={`font-semibold ${plColor(c.pnl)}`}>
                      {c.pnl === null ? "n/a" : `${signedMoney(c.pnl, currency)} (${pct(c.pnlPct, 1)})`}
                    </dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-1 text-sm text-muted">
        {spotDemo && <p className="text-[#6d28d9]">The gold price is in Demo Mode, so today&apos;s values are not shown.</p>}
        {lots.length > 0 && s.missingCost > 0 && (
          <p className="text-[#92400e]">
            {s.missingCost === 1 ? "One purchase has" : `${s.missingCost} purchases have`} no price paid
            {historyDemo ? ", and real gold history is not available," : " and no market price for that date,"} so{" "}
            {s.missingCost === 1 ? "it is" : "they are"} left out of profit and loss. Add the price you paid to include{" "}
            {s.missingCost === 1 ? "it" : "them"}.
          </p>
        )}
        {anyMarketCost && <p>≈ means you did not enter a price, so the gold market value on that day is used.</p>}
        <p>Values count the gold content only (karat ÷ 24). Shops add making charges, so selling back usually pays less.</p>
      </div>
    </div>
  );
}
