"use client";

import { KARATS, type Currency, type Unit } from "@/lib/constants";
import { money, pct, signedMoney, timeAgo, unitLabel } from "@/lib/format";
import type { Envelope, GoldQuote, GoldSpotMeta, Observation } from "@/lib/types";
import { useNow } from "@/hooks/useNow";
import PriceChart from "./PriceChart";
import StatusBadge from "./StatusBadge";

type SpotEnvelope = Envelope<GoldQuote, GoldSpotMeta & { marketStatusEstimated?: boolean }>;

/** The one headline of the page: today's gold price beside its recent history. */
export default function PriceHero({
  spot,
  error,
  history,
  historyDemo,
  currency,
  unit,
}: {
  spot: SpotEnvelope | null;
  error: string | null;
  history: Observation[] | null;
  historyDemo: boolean;
  currency: Currency;
  unit: Unit;
}) {
  const now = useNow(30_000);
  const q = spot?.observations[0];
  const meta = spot?.meta;
  const p = meta?.prices[currency][unit];
  const change = q?.change24hPct ?? null;
  const fx = meta?.fx;

  return (
    <section className="card-pine rise grid gap-6 p-5 sm:p-7 lg:grid-cols-[minmax(300px,400px)_minmax(0,1fr)] lg:gap-8" aria-labelledby="price-title">
      <div className="flex min-w-0 flex-col">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h2 id="price-title" className="text-[15px] font-medium text-pine-muted">
            Gold price today
          </h2>
          {spot && <StatusBadge status={spot.status} title={spot.notice ?? spot.provider} />}
        </div>

        {!spot || !p || !q ? (
          <div aria-busy="true">
            <div className="mt-4 h-14 w-60 animate-pulse rounded-lg bg-white/10" />
            <div className="mt-3 h-5 w-40 animate-pulse rounded bg-white/10" />
            {error && <p className="mt-4 text-sm text-[#ff9a8a]">Could not load the gold price: {error}</p>}
          </div>
        ) : (
          <>
            <p className="display num mt-3 text-[56px] leading-none text-pine-ink sm:text-[72px]" aria-live="polite">
              {money(p.price, currency)}
            </p>
            <p className="mt-2 text-[15px] text-pine-muted">per {unitLabel(unit)} of 24K gold</p>
            <p className={`num mt-3 text-[15px] font-medium ${change === null ? "text-pine-muted" : change > 0 ? "text-[#6fd3a0]" : change < 0 ? "text-[#ff9a8a]" : "text-pine-ink"}`}>
              {change === null ? (
                "Today's change is not available yet"
              ) : (
                <>
                  <span aria-hidden="true">{change > 0 ? "▲ " : change < 0 ? "▼ " : ""}</span>
                  {signedMoney(p.change24h, currency)} ({pct(change)}) today
                </>
              )}
            </p>

            <dl className="num mt-6 divide-y divide-[var(--pine-line)] border-y border-[var(--pine-line)] text-[15px]">
              {KARATS.filter((k) => k !== 24).map((k) => (
                <div key={k} className="flex items-center justify-between py-2.5">
                  <dt className="text-pine-muted">{k}K gold</dt>
                  <dd className="font-medium text-pine-ink">{money((p.price * k) / 24, currency)}</dd>
                </div>
              ))}
            </dl>

            <div className="mt-auto space-y-0.5 pt-5 text-sm text-pine-muted">
              <p>
                {spot.provider} · updated {timeAgo(spot.updatedAt, now)} · market {q.marketStatus === "open" ? "open" : "closed"}
              </p>
              {fx && (
                <p className="num" title={fx.notice ?? `${fx.provider}, ${fx.asOf}`}>
                  1 USD = {fx.rate.toFixed(3)} BHD{fx.source === "peg" ? " (CBB peg)" : ""}
                </p>
              )}
              {spot.notice && spot.status !== "demo" && <p className="text-gold-fill">{spot.notice}</p>}
            </div>
          </>
        )}
      </div>

      <div className="min-w-0 rounded-2xl bg-surface p-4 text-ink sm:p-5"><PriceChart history={history} isDemo={historyDemo} bhdPerUsd={fx?.rate ?? 0.376} currency={currency} unit={unit} /></div>
    </section>
  );
}
