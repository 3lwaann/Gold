"use client";

import { KARATS, type Currency, type Unit } from "@/lib/constants";
import { money, pct, signedMoney, timeAgo, unitLabel } from "@/lib/format";
import type { Envelope, GoldQuote, GoldSpotMeta, Observation } from "@/lib/types";
import { useNow } from "@/hooks/useNow";
import Sparkline from "./Sparkline";
import StatusBadge, { PegBadge } from "./StatusBadge";

type SpotEnvelope = Envelope<GoldQuote, GoldSpotMeta & { marketStatusEstimated?: boolean }>;

export default function GoldPriceCard({
  spot,
  spark,
  sparkDemo,
  error,
  currency,
  unit,
}: {
  spot: SpotEnvelope | null;
  /** Recent daily closes (any currency: only the shape and % change are shown). */
  spark: Observation[];
  sparkDemo: boolean;
  error: string | null;
  currency: Currency;
  unit: Unit;
}) {
  const now = useNow(1000);

  if (!spot) {
    return (
      <section className="card h-full p-6" aria-busy="true">
        <div className="h-4 w-32 animate-pulse rounded bg-[#eef2f7]" />
        <div className="mt-5 h-12 w-64 animate-pulse rounded bg-[#eef2f7]" />
        <div className="mt-3 h-4 w-40 animate-pulse rounded bg-[#eef2f7]" />
        {error && <p className="mt-4 text-sm text-down">Could not load the gold price: {error}</p>}
      </section>
    );
  }

  const q = spot.observations[0];
  const meta = spot.meta!;
  const p = meta.prices[currency][unit];
  const change = q.change24hPct;
  const up = (change ?? 0) > 0;
  const down = (change ?? 0) < 0;
  const sparkChange = spark.length > 1 ? ((spark[spark.length - 1].value - spark[0].value) / spark[0].value) * 100 : null;
  const fx = meta.fx;
  const stats = [
    { label: "Day high", value: p.high24h },
    { label: "Day low", value: p.low24h },
    { label: "Prev. close", value: p.prevClose },
  ].filter((s) => s.value !== null);

  return (
    <section className="card flex h-full flex-col p-4 sm:p-6" aria-labelledby="gold-price-title">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 id="gold-price-title" className="text-sm font-semibold text-ink">
          Gold price
        </h2>
        <StatusBadge status={spot.status} title={spot.notice ?? spot.provider} />
        <span
          className="text-[11px] text-muted"
          title={meta.marketStatusEstimated ? "Estimated from the usual trading hours (Sun 22:00 to Fri 22:00 UTC)" : "Reported by the provider"}
        >
          Market {q.marketStatus === "open" ? "open" : "closed"}
        </span>
      </div>

      <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <p className="num text-4xl font-semibold tracking-tight text-ink xl:text-[2.75rem] xl:leading-tight" aria-live="polite">
            {money(p.price, currency)}
          </p>
          <p className="mt-0.5 text-sm text-muted">
            per {unitLabel(unit)} · 24K
          </p>
          <p className={`num mt-2 text-sm font-medium ${up ? "text-up" : down ? "text-down" : "text-muted"}`}>
            {change === null ? (
              "Daily change not available yet"
            ) : (
              <>
                <span aria-hidden="true">{up ? "▲ " : down ? "▼ " : ""}</span>
                {signedMoney(p.change24h, currency)} ({pct(change)}) <span className="font-normal text-muted">today</span>
              </>
            )}
          </p>
        </div>
        {spark.length > 1 && (
          <div className="flex flex-col items-end">
            <Sparkline data={spark} color="#b45309" width={160} height={48} />
            <p className="num mt-1 text-xs text-muted">
              3 months {sparkChange !== null ? pct(sparkChange, 1) : ""}
              {sparkDemo ? " (sample)" : ""}
            </p>
          </div>
        )}
      </div>

      {stats.length > 0 && (
        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-hairline pt-3">
          {stats.map((s) => (
            <div key={s.label} className="min-w-0">
              <dt className="text-xs text-muted">{s.label}</dt>
              <dd className="num truncate text-sm font-medium text-ink">{money(s.value, currency)}</dd>
            </div>
          ))}
        </dl>
      )}

      <div className="mt-4 border-t border-hairline pt-3">
        <p className="text-xs text-muted">
          By karat, per {unitLabel(unit)}
        </p>
        <dl className="mt-1.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {KARATS.map((k) => (
            <div key={k} className="min-w-0 rounded-lg bg-canvas px-2.5 py-2">
              <dt className="text-xs font-medium text-muted">{k}K</dt>
              <dd className="num truncate text-sm font-semibold text-ink">{money((p.price * k) / 24, currency)}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="mt-auto space-y-1 pt-4 text-xs text-muted">
        <p className="num">
          {spot.provider} · updated {timeAgo(spot.updatedAt, now)}
        </p>
        <p className="num flex flex-wrap items-center gap-x-2">
          <span>1 USD = {fx.rate.toFixed(4)} BHD</span>
          {fx.source === "peg" ? <PegBadge short title={fx.notice} /> : <StatusBadge status={fx.status} title={`${fx.provider}, ${fx.asOf}`} />}
        </p>
        {spot.notice && spot.status !== "demo" && <p className="text-[#92400e]">{spot.notice}</p>}
      </div>
    </section>
  );
}
