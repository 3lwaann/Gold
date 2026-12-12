import { GRAMS_PER_TROY_OUNCE, type Currency, type Unit } from "@/lib/constants";
import { money, num, pct, signedMoney, unitLabel } from "@/lib/format";
import type { PortfolioSummary } from "@/lib/portfolio";
import { CARD_TITLE, MORE_LINK } from "@/lib/ui";

/** Short version of "My gold" for the overview. */
export default function MyGoldSummary({
  summary,
  currency,
  unit,
  spotMissing,
}: {
  summary: PortfolioSummary;
  currency: Currency;
  unit: Unit;
  spotMissing: boolean;
}) {
  const perUnit = unit === "gram" ? 1 : GRAMS_PER_TROY_OUNCE;
  const s = summary;
  const hasPnl = s.valueNow !== null && s.count > s.missingCost;
  const hasVat = s.vat > 0;
  const tone = !hasPnl || Math.abs(s.pnl) < 1e-9 ? "text-ink" : s.pnl > 0 ? "text-up" : "text-down";

  return (
    <section className="card flex h-full flex-col p-6" aria-labelledby="mygold-sum-title">
      <div className="flex items-center justify-between gap-3">
        <h2 id="mygold-sum-title" className={CARD_TITLE}>
          My gold
        </h2>
        {s.count > 0 && (
          <a href="#my-gold" className={MORE_LINK}>
            See all
          </a>
        )}
      </div>

      {s.count === 0 ? (
        <div className="mt-3 flex flex-1 flex-col">
          <p className="text-[15px] leading-relaxed text-soft">
            Add the gold you bought, with the date and price. You will see what it is worth today and your profit or loss.
          </p>
          <div className="mt-auto pt-5">
            <a href="#my-gold" className="inline-block rounded-lg bg-primary px-4 py-2.5 text-[15px] font-medium text-white hover:bg-[#1e40af]">
              Add a purchase
            </a>
          </div>
        </div>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted">Worth today</p>
          <p className="text-[32px] leading-tight font-semibold tracking-tight text-ink">{money(s.valueNow, currency)}</p>
          {spotMissing && <p className="text-sm text-[#6d28d9]">Waiting for a real gold price.</p>}
          <dl className="num mt-4 divide-y divide-hairline border-t border-hairline text-[15px]">
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-soft">Profit / loss{hasVat ? " before VAT" : ""}</dt>
              <dd className={`text-right font-semibold ${tone}`}>
                {hasPnl ? `${signedMoney(s.pnl, currency)} (${pct(s.pnlPct, 1)})` : "n/a"}
                {hasPnl && hasVat && (
                  <span className="block text-sm font-normal text-muted">After VAT {signedMoney(s.pnlAfterVat, currency)}</span>
                )}
              </dd>
            </div>
            <div className="flex items-start justify-between gap-3 py-2.5">
              <dt className="text-soft">You paid</dt>
              <dd className="text-right font-medium text-ink">
                {money(s.paid, currency)}
                {hasVat && <span className="block text-sm font-normal text-muted">incl. {money(s.vat, currency)} VAT</span>}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-soft">Gold you own</dt>
              <dd className="font-medium text-ink">
                {num(s.grams, 2)} g · {s.count} {s.count === 1 ? "item" : "items"}
              </dd>
            </div>
            <div className="flex items-center justify-between border-b border-hairline py-2.5">
              <dt className="text-soft">Break-even (24K per {unitLabel(unit, true)})</dt>
              <dd className="font-medium text-ink">
                {s.breakEvenPerGram === null ? "n/a" : money(s.breakEvenPerGram * perUnit, currency)}
              </dd>
            </div>
          </dl>
          <div className="mt-auto pt-5">
            <a href="#my-gold" className="inline-block rounded-lg border border-hairline px-4 py-2 text-[15px] font-medium text-soft hover:bg-canvas">
              Add or edit purchases
            </a>
          </div>
        </>
      )}
    </section>
  );
}
