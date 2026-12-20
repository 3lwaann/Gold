"use client";

import { useRef, useState, type FormEvent } from "react";
import { GRAMS_PER_TROY_OUNCE, KARATS, type Currency, type Unit } from "@/lib/constants";
import { money, num, pct, shortDate, signedMoney, unitLabel } from "@/lib/format";
import { bahrainVatRate, sanitizeLots, vatIncluded, type Lot, type LotCalc, type PortfolioSummary } from "@/lib/portfolio";
import type { PortfolioStore } from "@/hooks/usePortfolio";

const field =
  "num w-full rounded-lg border border-hairline bg-surface px-3 py-2.5 text-[15px] text-ink placeholder:text-muted focus:border-primary focus:outline-none disabled:bg-canvas disabled:text-muted";
const selectCls =
  "rounded-lg border border-hairline bg-surface px-2.5 py-2.5 text-[15px] text-ink focus:border-primary focus:outline-none disabled:bg-canvas disabled:text-muted";
const labelCls = "mb-1.5 block text-sm font-medium text-soft";

// Breakdown colours: gold for the metal, blue for making charges, neutral grey for tax.
const C_GOLD = "var(--series-gold)";
const C_EXTRA = "var(--series-compare)";
const C_VAT = "var(--muted)";

type VatMode = "none" | "rate" | "amount";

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

function initialVatMode(lot: Lot | null): VatMode {
  if (!lot || lot.vat === null || lot.paid === null) return "none";
  const rate = bahrainVatRate(lot.date);
  return rate && Math.abs(vatIncluded(lot.paid, rate) - lot.vat) < 0.0015 ? "rate" : "amount";
}

function PurchaseForm({
  today,
  currency,
  initial,
  onSave,
  onCancel,
}: {
  today: string;
  currency: Currency;
  initial: Lot | null;
  onSave: (lot: Omit<Lot, "id">) => void;
  onCancel: (() => void) | null;
}) {
  const [date, setDate] = useState(initial?.date ?? today);
  const [weight, setWeight] = useState(initial ? String(initial.weight) : "");
  const [unit, setUnit] = useState<Unit>(initial?.unit ?? "gram");
  const [karat, setKarat] = useState(initial?.karat ?? 21);
  const [paid, setPaid] = useState(initial?.paid != null ? String(initial.paid) : "");
  const [paidCurrency, setPaidCurrency] = useState<Currency>(initial?.paidCurrency ?? currency);
  const [vatMode, setVatMode] = useState<VatMode>(() => initialVatMode(initial));
  const [vatAmount, setVatAmount] = useState(initial?.vat != null ? String(initial.vat) : "");
  const [note, setNote] = useState(initial?.note ?? "");
  const [error, setError] = useState<string | null>(null);

  const rate = bahrainVatRate(date);
  const paidNum = paid.trim() === "" ? null : Number(paid);
  const hasPaid = paidNum !== null && paidNum > 0;
  // A rate that no longer applies (date moved before 2019) falls back to "No VAT".
  const mode: VatMode = !hasPaid ? "none" : vatMode === "rate" && !rate ? "none" : vatMode;
  const vatPreview = mode === "rate" && hasPaid ? vatIncluded(paidNum, rate) : null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const w = Number(weight);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || date < "1970-01-01") return setError("Pick a purchase date up to today.");
    if (!(w > 0)) return setError("Enter the weight, for example 10.");
    if (paidNum !== null && !(paidNum > 0)) return setError("Price paid must be a positive number, or leave it empty.");
    let vat: number | null = null;
    if (hasPaid && mode === "rate") vat = Math.round(vatIncluded(paidNum, rate) * 1000) / 1000;
    if (hasPaid && mode === "amount") {
      const v = Number(vatAmount);
      if (!(v > 0) || v >= paidNum) return setError("VAT must be more than 0 and less than the total price.");
      vat = v;
    }
    onSave({ date, weight: w, unit, karat, paid: hasPaid ? paidNum : null, paidCurrency, vat, note: note.trim() });
    if (!initial) {
      setWeight("");
      setPaid("");
      setVatAmount("");
      setNote("");
    }
    setError(null);
  };

  return (
    <form onSubmit={submit} className="card p-6" aria-labelledby="add-title">
      <h3 id="add-title" className="text-[17px] font-semibold text-ink">
        {initial ? "Edit purchase" : "Add a purchase"}
      </h3>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-[160px_minmax(0,1fr)_100px_minmax(0,1.2fr)_minmax(0,1.3fr)_minmax(0,1.1fr)]">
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
        <div>
          <span className={labelCls} id="vat-label">
            VAT in that price
          </span>
          <div className="flex gap-2">
            <select
              aria-labelledby="vat-label"
              value={mode}
              disabled={!hasPaid}
              onChange={(e) => setVatMode(e.target.value as VatMode)}
              className={`${selectCls} min-w-0 flex-1`}
            >
              <option value="none">No VAT</option>
              {rate > 0 && <option value="rate">Includes {rate}% VAT</option>}
              <option value="amount">Enter amount</option>
            </select>
            {mode === "amount" && (
              <input
                aria-label="VAT amount"
                inputMode="decimal"
                placeholder="VAT"
                value={vatAmount}
                onChange={(e) => setVatAmount(e.target.value.replace(/[^0-9.]/g, ""))}
                className={`${field} w-28`}
              />
            )}
          </div>
          {vatPreview !== null && (
            <p className="num mt-1 text-sm text-muted">
              VAT {money(vatPreview, paidCurrency)}, so {money(paidNum! - vatPreview, paidCurrency)} before VAT
            </p>
          )}
        </div>
        <label className="block">
          <span className={labelCls}>
            Note <span className="font-normal text-muted">(optional)</span>
          </span>
          <input value={note} maxLength={80} placeholder="Bracelet, coin, bar..." onChange={(e) => setNote(e.target.value)} className={field} />
        </label>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="submit" className="rounded-lg bg-primary px-5 py-2.5 text-[15px] font-medium text-on-primary hover:opacity-90">
          {initial ? "Save changes" : "Add purchase"}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className="rounded-lg px-4 py-2.5 text-[15px] font-medium text-soft hover:bg-canvas">
            Cancel
          </button>
        )}
        <p className={`text-sm ${error ? "text-down" : "text-muted"}`} role={error ? "alert" : undefined}>
          {error ??
            "Your receipt shows the VAT. Jewellery usually has VAT. Certified investment bars and coins (99% pure or more) are often VAT-free. No receipt? Leave the price empty to use the market price that day."}
        </p>
      </div>
    </form>
  );
}

/** One whole split into its parts: gold value, making charges, VAT. */
function Breakdown({ s, currency }: { s: PortfolioSummary; currency: Currency }) {
  const b = s.breakdown;
  const total = b.goldThen + b.extra + b.vat;
  if (!b.count || total <= 0) return null;
  const parts = [
    { key: "gold", label: "Gold value when you bought", value: b.goldThen, color: C_GOLD },
    { key: "extra", label: "Making charges and dealer premium", value: b.extra, color: C_EXTRA },
    { key: "vat", label: "VAT", value: b.vat, color: C_VAT },
  ];
  const barTotal = parts.reduce((t, p) => t + Math.max(0, p.value), 0);
  const g = b.goldChange;
  const costs = Math.max(0, b.extra) + b.vat;

  return (
    <section className="card p-6" aria-labelledby="breakdown-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="breakdown-title" className="text-[17px] font-semibold text-ink">
          Where your money went
        </h3>
        {b.count < s.count && (
          <p className="text-sm text-muted">
            {b.count} of {s.count} purchases (those with a price paid and a market price that day)
          </p>
        )}
      </div>

      <div
        className="mt-4 flex h-2 w-full gap-0.5 overflow-hidden rounded-full"
        role="img"
        aria-label={parts.map((p) => `${p.label}: ${money(p.value, currency)}`).join(", ")}
      >
        {parts
          .filter((p) => p.value > 0)
          .map((p) => (
            <div key={p.key} className="h-full first:rounded-l-full last:rounded-r-full" style={{ width: `${(p.value / barTotal) * 100}%`, background: p.color }} />
          ))}
      </div>

      <dl className="num mt-4 grid gap-x-8 gap-y-2 text-[15px] md:grid-cols-3">
        {parts.map((p) => (
          <div key={p.key} className="flex items-center justify-between gap-3 md:block">
            <dt className="flex items-center gap-2 text-soft">
              <span aria-hidden="true" className="size-2.5 shrink-0 rounded-sm" style={{ background: p.color }} />
              {p.label}
            </dt>
            <dd className="font-medium text-ink md:mt-0.5 md:pl-[18px]">
              {money(p.value, currency)} <span className="font-normal text-muted">({num((p.value / total) * 100, 0)}%)</span>
            </dd>
          </div>
        ))}
      </dl>

      {g !== null && (
        <p className="mt-4 border-t border-hairline pt-4 text-[15px] leading-relaxed text-soft">
          Since you bought, the gold itself is worth{" "}
          <span className={`font-semibold ${plColor(g)}`}>
            {money(Math.abs(g), currency)} {g >= 0 ? "more" : "less"}
          </span>{" "}
          ({pct((g / b.goldThen) * 100, 1)}).
          {costs > 0 &&
            ` You also paid ${money(costs, currency)} in making charges${b.vat > 0 ? " and VAT" : ""}. Shops usually do not pay that back when you sell, so it shows up as a loss until the gold price rises enough to cover it.`}
        </p>
      )}
    </section>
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
  const [editing, setEditing] = useState<Lot | null>(null);
  const [removed, setRemoved] = useState<Lot | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLDivElement>(null);

  const perUnit = unit === "gram" ? 1 : GRAMS_PER_TROY_OUNCE;
  const ul = unitLabel(unit, true);
  const nowPerUnit = nowUsdOz === null ? null : (nowUsdOz / GRAMS_PER_TROY_OUNCE) * (currency === "BHD" ? bhdPerUsd : 1) * perUnit;
  const breakEven = s.breakEvenPerGram === null ? null : s.breakEvenPerGram * perUnit;
  const breakEvenVat = s.breakEvenAfterVatPerGram === null ? null : s.breakEvenAfterVatPerGram * perUnit;
  const vsBreakEven = breakEven && nowPerUnit !== null ? ((nowPerUnit - breakEven) / breakEven) * 100 : null;
  const showForm = formOpen || editing !== null || lots.length === 0;
  const anyMarketCost = calcs.some((c) => c.costSource === "market");
  const hasPnl = s.valueNow !== null && s.count > s.missingCost;
  const hasVat = s.vat > 0;

  const remove = (lot: Lot) => {
    store.remove(lot.id);
    setRemoved(lot);
    setMessage(null);
    if (editing?.id === lot.id) setEditing(null);
  };

  const startEdit = (lot: Lot) => {
    setEditing(lot);
    setFormOpen(false);
    setRemoved(null);
    setMessage(null);
    requestAnimationFrame(() => formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  const exportFile = () => {
    const body = JSON.stringify({ app: "gold-research-observatory", version: 2, exportedAt: new Date().toISOString(), lots }, null, 2);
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

  const premium = (c: LotCalc) =>
    c.premiumPct === null ? null : `${num(Math.abs(c.premiumPct), 0)}% ${c.premiumPct >= 0 ? "above" : "below"} gold value`;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="display text-3xl text-ink sm:text-4xl">My gold</h2>
          <p className="mt-1 text-[15px] text-soft">Saved only in this browser.</p>
        </div>
        <div className="flex items-center gap-2">
          {lots.length > 0 && !showForm && (
            <button type="button" onClick={() => setFormOpen(true)} className="btn-gold whitespace-nowrap px-4 py-2.5 text-[15px]">
              Add purchase
            </button>
          )}
          <details className="relative">
            <summary aria-label="More" className="grid size-10 place-items-center rounded-full bg-tint text-ink">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                <circle cx="5" cy="12" r="1.5" />
                <circle cx="12" cy="12" r="1.5" />
                <circle cx="19" cy="12" r="1.5" />
              </svg>
            </summary>
            <div className="card absolute right-0 z-20 mt-2 w-48 p-2 shadow-2xl ring-1 ring-[var(--hairline)]">
              {lots.length > 0 && (
                <button type="button" onClick={exportFile} className="w-full rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-tint">
                  Export backup
                </button>
              )}
              <button type="button" onClick={() => fileRef.current?.click()} className="w-full rounded-xl px-3 py-2.5 text-left text-[15px] hover:bg-tint">
                Import backup
              </button>
            </div>
          </details>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={(e) => importFile(e.target.files?.[0])} />
        </div>
      </div>

      {lots.length > 0 && (
        <section className="card-pine rise grid gap-6 p-6 sm:p-8 lg:grid-cols-[1.2fr_2fr] lg:items-end" aria-label="Summary">
          <div>
            <p className="text-[15px] text-pine-muted">Worth today</p>
            <p className="money display num mt-1 text-[48px] leading-none text-pine-ink sm:text-[64px]">{money(s.valueNow, currency)}</p>
            <p className="mt-2 text-sm text-pine-muted">
              {num(s.grams, 2)} g, {num(s.fineGrams, 2)} g pure gold
            </p>
          </div>
          <dl className="num grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="border-t border-[var(--pine-line)] pt-3">
              <dt className="text-sm text-pine-muted">{hasVat ? "Profit / loss before VAT" : "Profit / loss"}</dt>
              <dd className={`money mt-1 text-2xl font-semibold ${!hasPnl || Math.abs(s.pnl) < 1e-9 ? "text-pine-ink" : s.pnl > 0 ? "text-[#6fd3a0]" : "text-[#ff9a8a]"}`}>
                {hasPnl ? signedMoney(s.pnl, currency) : "n/a"}
              </dd>
              <dd className="text-sm text-pine-muted">
                {hasPnl && s.pnlPct !== null ? pct(s.pnlPct, 1) : ""}
                {hasPnl && hasVat ? `${s.pnlPct !== null ? ", " : ""}after VAT ${signedMoney(s.pnlAfterVat, currency)}` : ""}
              </dd>
            </div>
            <div className="border-t border-[var(--pine-line)] pt-3">
              <dt className="text-sm text-pine-muted">You paid</dt>
              <dd className="money mt-1 text-2xl font-semibold text-pine-ink">{money(s.paid, currency)}</dd>
              <dd className="text-sm text-pine-muted">
                {hasVat ? `incl. ${money(s.vat, currency)} VAT` : `${s.count} purchase${s.count === 1 ? "" : "s"}`}
                {s.missingCost ? `, ${s.missingCost} without a price` : ""}
              </dd>
            </div>
            <div className="border-t border-[var(--pine-line)] pt-3">
              <dt className="text-sm text-pine-muted">Break-even (24K per {ul})</dt>
              <dd className="money mt-1 text-2xl font-semibold text-pine-ink">{money(breakEven, currency)}</dd>
              <dd className="text-sm text-pine-muted">
                {vsBreakEven === null ? "" : `Gold is ${num(Math.abs(vsBreakEven), 1)}% ${vsBreakEven > 0 ? "above" : "below"} it`}
                {hasVat && breakEvenVat !== null ? `${vsBreakEven === null ? "" : ", "}with VAT ${money(breakEvenVat, currency)}` : ""}
              </dd>
            </div>
          </dl>
        </section>
      )}

      {showForm && (
        <div ref={formRef} className="scroll-mt-32">
          <PurchaseForm
            key={editing?.id ?? "new"}
            today={today}
            currency={currency}
            initial={editing}
            onSave={(l) => {
              if (editing) store.save({ ...l, id: editing.id });
              else store.add(l);
              setFormOpen(false);
              setEditing(null);
              setRemoved(null);
              setMessage(editing ? "Saved your changes." : null);
            }}
            onCancel={lots.length ? () => (setFormOpen(false), setEditing(null)) : null}
          />
        </div>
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
                  store.save(removed);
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
        <section className="card p-2 sm:p-3" aria-labelledby="lots-title">
          <h3 id="lots-title" className="px-4 pt-3 pb-2 text-[17px] font-semibold text-ink">
            Your purchases
          </h3>
          <ul className="num">
            {calcs.map((c) => (
              <li key={c.lot.id} className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl px-4 py-4 hover:bg-tint/50 md:grid-cols-[minmax(0,1.4fr)_1fr_1fr_1fr_auto] md:items-center">
                <div className="col-span-2 min-w-0 md:col-span-1">
                  <p className="font-medium text-ink">
                    {weightText(c.lot)} of {c.lot.karat}K{c.lot.note ? `, ${c.lot.note}` : ""}
                  </p>
                  <p className="text-sm text-muted">
                    {shortDate(c.lot.date)}, {heldText(c.daysHeld).toLowerCase()}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-muted">Paid</p>
                  <p className="money font-medium text-ink">
                    {c.paid === null ? "Not entered" : `${c.costSource === "market" ? "≈ " : ""}${money(c.paid, currency)}`}
                  </p>
                  {c.vat > 0 && <p className="text-sm text-muted">incl. {money(c.vat, currency)} VAT</p>}
                  {c.costSource === "paid" && premium(c) && <p className="text-sm text-muted">{premium(c)}</p>}
                </div>
                <div>
                  <p className="text-sm text-muted">Worth today</p>
                  <p className="money font-medium text-ink">{money(c.valueNow, currency)}</p>
                  {c.goldChangePct !== null && <p className={`text-sm ${plColor(c.goldChangePct)}`}>gold {pct(c.goldChangePct, 1)}</p>}
                </div>
                <div>
                  <p className="text-sm text-muted">Profit / loss{c.vat > 0 ? " before VAT" : ""}</p>
                  <p className={`money font-semibold ${plColor(c.pnl)}`}>
                    {c.pnl === null ? <span className="font-normal text-muted">n/a</span> : `${signedMoney(c.pnl, currency)} (${pct(c.pnlPct, 1)})`}
                  </p>
                  {c.vat > 0 && c.pnlAfterVat !== null && <p className="text-sm text-muted">after VAT {signedMoney(c.pnlAfterVat, currency)}</p>}
                </div>
                <div className="col-span-2 flex gap-1 md:col-span-1 md:justify-end">
                  <button
                    type="button"
                    onClick={() => startEdit(c.lot)}
                    aria-label={`Edit the purchase from ${shortDate(c.lot.date)}`}
                    className="rounded-lg px-3 py-1.5 text-sm font-medium text-ink hover:bg-tint"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(c.lot)}
                    aria-label={`Remove the purchase from ${shortDate(c.lot.date)}`}
                    className="rounded-lg px-3 py-1.5 text-sm text-muted hover:bg-tint hover:text-down"
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {lots.length > 0 && <Breakdown s={s} currency={currency} />}

      <div className="space-y-1 text-sm text-muted">
        {spotDemo && <p className="text-demo">The gold price is sample data, so today&apos;s values are not shown.</p>}
        {lots.length > 0 && s.missingCost > 0 && (
          <p className="text-warn">
            {s.missingCost === 1 ? "One purchase has" : `${s.missingCost} purchases have`} no price paid
            {historyDemo ? " and real gold history is not available" : " and no market price for that date"}, so left out of profit and loss.
          </p>
        )}
        {anyMarketCost && <p>≈ means no price was entered, so the gold market value that day is used.</p>}
        <p>Values count the gold only (karat ÷ 24). Profit and loss are before VAT. Shops add making charges, so selling back usually pays less.</p>
      </div>
    </div>
  );
}
