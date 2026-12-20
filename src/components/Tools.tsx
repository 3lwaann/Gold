"use client";

import { useState } from "react";
import { GRAMS_PER_TROY_OUNCE, KARATS, type Currency } from "@/lib/constants";
import { money, num } from "@/lib/format";
import { useLocalStorage } from "@/hooks/useLocalStorage";

const TOLA_G = 11.6638038;
const NISAB_G = 85;

const input =
  "num w-full rounded-xl bg-white/70 px-3.5 py-3 text-[16px] text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-[var(--gold-fill)]";
const lbl = "mb-1.5 block text-sm font-medium text-soft";

function Tool({ title, text, tone, children }: { title: string; text: string; tone: string; children: React.ReactNode }) {
  return (
    <section className={`tint ${tone} flex flex-col p-6`}>
      <h3 className="text-[17px] font-semibold tracking-tight text-ink">{title}</h3>
      <p className="mt-1 text-sm text-muted">{text}</p>
      <div className="mt-5 flex flex-1 flex-col gap-4">{children}</div>
    </section>
  );
}

function Out({ label, value, big = false }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-black/10 pt-3">
      <span className="text-[15px] text-soft">{label}</span>
      <span className={`num font-semibold text-ink ${big ? "display text-3xl" : "text-lg"}`}>{value}</span>
    </div>
  );
}

const n = (s: string) => {
  const v = Number(s);
  return Number.isFinite(v) && v > 0 ? v : 0;
};

function Estimator({ perGram24, currency }: { perGram24: number | null; currency: Currency }) {
  const [weight, setWeight] = useState("10");
  const [karat, setKarat] = useState(21);
  const [making, setMaking] = useState("12");
  const [vat, setVat] = useState("10");
  const [haircut, setHaircut] = useState("5");
  const grams = n(weight);
  const fine = (grams * karat) / 24;
  const metal = perGram24 === null ? null : fine * perGram24;
  const buy = metal === null ? null : metal * (1 + n(making) / 100) * (1 + n(vat) / 100);
  const sell = metal === null ? null : metal * (1 - n(haircut) / 100);
  return (
    <Tool tone="tint-sand" title="Buy or sell estimate" text="What a piece should cost today, and what a shop may pay you for it.">
      <div className="grid grid-cols-2 gap-3">
        <label>
          <span className={lbl}>Weight (grams)</span>
          <input inputMode="decimal" value={weight} onChange={(e) => setWeight(e.target.value.replace(/[^0-9.]/g, ""))} className={input} />
        </label>
        <label>
          <span className={lbl}>Karat</span>
          <select value={karat} onChange={(e) => setKarat(Number(e.target.value))} className={input}>
            {KARATS.map((k) => (
              <option key={k} value={k}>
                {k}K
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className={lbl}>Making charge %</span>
          <input inputMode="decimal" value={making} onChange={(e) => setMaking(e.target.value.replace(/[^0-9.]/g, ""))} className={input} />
        </label>
        <label>
          <span className={lbl}>VAT %</span>
          <input inputMode="decimal" value={vat} onChange={(e) => setVat(e.target.value.replace(/[^0-9.]/g, ""))} className={input} />
        </label>
      </div>
      <label>
        <span className={lbl}>Shop deduction when selling %</span>
        <input inputMode="decimal" value={haircut} onChange={(e) => setHaircut(e.target.value.replace(/[^0-9.]/g, ""))} className={input} />
      </label>
      <div className="mt-auto space-y-3">
        <Out label="Gold value today" value={money(metal, currency)} />
        <Out label="Buying costs about" value={money(buy, currency)} big />
        <Out label="Selling pays about" value={money(sell, currency)} big />
      </div>
      <p className="text-sm text-muted">Making charge, VAT and deduction are your inputs. Shops differ, so check a quote.</p>
    </Tool>
  );
}

function Zakat({ perGram24, fineGrams, currency }: { perGram24: number | null; fineGrams: number; currency: Currency }) {
  const [grams, setGrams] = useState(fineGrams > 0 ? fineGrams.toFixed(2) : "");
  const g = n(grams);
  const due = g >= NISAB_G;
  return (
    <Tool tone="tint-sage" title="Zakat on gold" text={`Zakat is 2.5% of your gold once it reaches ${NISAB_G} g of pure (24K) gold.`}>
      <label>
        <span className={lbl}>Pure 24K gold you own (grams)</span>
        <input inputMode="decimal" placeholder="0" value={grams} onChange={(e) => setGrams(e.target.value.replace(/[^0-9.]/g, ""))} className={input} />
      </label>
      {fineGrams > 0 && (
        <button type="button" onClick={() => setGrams(fineGrams.toFixed(2))} className="btn-ghost bg-white/70 self-start px-3.5 py-2 text-sm">
          Use my gold ({num(fineGrams, 2)} g)
        </button>
      )}
      <div className="mt-auto space-y-3">
        <Out label="Reaches the minimum?" value={g === 0 ? "n/a" : due ? "Yes" : `No, ${num(NISAB_G - g, 1)} g short`} />
        <Out label="Zakat due (gold)" value={due ? `${num(g * 0.025, 3)} g` : "0 g"} big />
        <Out label="Worth today" value={due ? money(perGram24 === null ? null : g * 0.025 * perGram24, currency) : money(0, currency)} />
      </div>
      <p className="text-sm text-muted">A simple guide for gold held for a full year. Ask a scholar about your case.</p>
    </Tool>
  );
}

function Converter() {
  const [v, setV] = useState("1");
  const [from, setFrom] = useState<"g" | "oz" | "tola" | "kg">("oz");
  const f = { g: 1, oz: GRAMS_PER_TROY_OUNCE, tola: TOLA_G, kg: 1000 }[from];
  const g = n(v) * f;
  return (
    <Tool tone="tint-lilac" title="Weight converter" text="Grams, troy ounces, tola and kilograms.">
      <div className="grid grid-cols-[1fr_auto] gap-3">
        <input inputMode="decimal" aria-label="Amount" value={v} onChange={(e) => setV(e.target.value.replace(/[^0-9.]/g, ""))} className={input} />
        <select aria-label="Unit" value={from} onChange={(e) => setFrom(e.target.value as typeof from)} className={input}>
          <option value="g">grams</option>
          <option value="oz">troy oz</option>
          <option value="tola">tola</option>
          <option value="kg">kg</option>
        </select>
      </div>
      <div className="mt-auto space-y-3">
        <Out label="Grams" value={num(g, 3)} big={from !== "g"} />
        <Out label="Troy ounces" value={num(g / GRAMS_PER_TROY_OUNCE, 4)} big={from !== "oz"} />
        <Out label="Tola" value={num(g / TOLA_G, 3)} />
        <Out label="Kilograms" value={num(g / 1000, 4)} />
      </div>
    </Tool>
  );
}

function Alert({ perGram24, perUnitPrice, unitName, currency }: { perGram24: number | null; perUnitPrice: number | null; unitName: string; currency: Currency }) {
  const [target, setTarget] = useLocalStorage<string>("gro.alert.target", "");
  const [dir, setDir] = useLocalStorage<"above" | "below">("gro.alert.dir", "above");
  const t = n(target);
  const hit = t > 0 && perUnitPrice !== null && (dir === "above" ? perUnitPrice >= t : perUnitPrice <= t);
  void perGram24;
  return (
    <Tool tone="tint-sky" title="Price target" text="Pick a price. This page tells you when gold reaches it. It checks while the page is open.">
      <div className="grid grid-cols-[auto_1fr] gap-3">
        <select aria-label="Direction" value={dir} onChange={(e) => setDir(e.target.value as "above" | "below")} className={input}>
          <option value="above">At or above</option>
          <option value="below">At or below</option>
        </select>
        <input inputMode="decimal" aria-label={`Target price per ${unitName}`} placeholder={`${currency} per ${unitName}`} value={target} onChange={(e) => setTarget(e.target.value.replace(/[^0-9.]/g, ""))} className={input} />
      </div>
      <div className="mt-auto space-y-3">
        <Out label={`Gold now (per ${unitName}, 24K)`} value={money(perUnitPrice, currency)} />
        <div className={`rounded-xl px-4 py-3 text-[15px] font-medium ${hit ? "bg-gold-fill text-on-gold" : "bg-white/70 text-soft"}`} role="status">
          {t === 0 ? "No target set." : perUnitPrice === null ? "Waiting for a price." : hit ? "Target reached." : `${money(Math.abs(t - perUnitPrice), currency)} ${dir === "above" ? "to go up" : "to go down"}.`}
        </div>
      </div>
    </Tool>
  );
}

export default function Tools({
  perUnitPrice,
  unitName,
  currency,
  demo,
  fineGrams,
}: {
  /** 24K price per selected unit in the selected currency. */
  perUnitPrice: number | null;
  unitName: string;
  currency: Currency;
  demo: boolean;
  fineGrams: number;
}) {
  const perGram24 = demo || perUnitPrice === null ? null : perUnitPrice / (unitName === "gram" ? 1 : GRAMS_PER_TROY_OUNCE);
  return (
    <div className="space-y-6">
      <div>
        <h2 className="display text-3xl text-ink sm:text-4xl">Tools</h2>
        <p className="mt-1 text-[15px] text-soft">Quick sums for buying, selling and giving zakat.</p>
        {demo && <p className="mt-2 text-sm text-demo">The gold price is sample data, so money amounts are not shown.</p>}
      </div>
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        <Estimator perGram24={perGram24} currency={currency} />
        <Zakat perGram24={perGram24} fineGrams={fineGrams} currency={currency} />
        <Alert perGram24={perGram24} perUnitPrice={demo ? null : perUnitPrice} unitName={unitName} currency={currency} />
        <Converter />
      </div>
    </div>
  );
}
