"use client";

import { useEffect, useState } from "react";
import type { Currency, Unit } from "@/lib/constants";
import { clockTime, money, pct, signedMoney, timeAgo, unitLabel } from "@/lib/format";
import type { Envelope, GoldQuote, GoldSpotMeta, Observation, SeriesMeta } from "@/lib/types";
import Sparkline from "./Sparkline";
import StatusBadge, { PegBadge } from "./StatusBadge";

type SpotEnvelope = Envelope<GoldQuote, GoldSpotMeta & { marketStatusEstimated?: boolean }>;

function useNow(ms: number) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium tracking-wide text-muted uppercase">{label}</dt>
      <dd className="num mt-0.5 truncate text-sm font-medium text-ink" title={hint}>
        {value}
      </dd>
    </div>
  );
}

export default function GoldPriceCard({
  spot,
  spark,
  error,
  currency,
  unit,
}: {
  spot: SpotEnvelope | null;
  spark: Envelope<Observation, SeriesMeta> | null;
  error: string | null;
  currency: Currency;
  unit: Unit;
}) {
  const now = useNow(1000);

  if (!spot) {
    return (
      <section className="card p-6" aria-busy="true">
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
  const up = (q.change24hPct ?? 0) > 0;
  const down = (q.change24hPct ?? 0) < 0;
  const changeColor = up ? "text-up" : down ? "text-down" : "text-muted";
  const sparkData = spark?.observations ?? [];
  const sparkChange =
    sparkData.length > 1 ? ((sparkData[sparkData.length - 1].value - sparkData[0].value) / sparkData[0].value) * 100 : null;
  const fx = meta.fx;

  return (
    <section className="card relative overflow-hidden p-5 sm:p-6" aria-labelledby="gold-price-title">
      <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 size-64 rounded-full bg-[radial-gradient(circle,rgba(217,119,6,0.12),transparent_70%)]" />
      <div className="flex flex-wrap items-center gap-2">
        <h2 id="gold-price-title" className="text-sm font-semibold text-ink">
          Gold Spot <span className="font-normal text-muted">XAU</span>
        </h2>
        <StatusBadge status={spot.status} title={spot.notice ?? spot.provider} />
        <span
          className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
            q.marketStatus === "open" ? "bg-[#f0fdf4] text-[#15803d]" : "bg-[#f1f5f9] text-muted"
          }`}
          title={meta.marketStatusEstimated ? "Estimated from the usual trading schedule (Sun 22:00 to Fri 22:00 UTC)" : "Reported by the provider"}
        >
          Market {q.marketStatus === "open" ? "open" : "closed"}
          {meta.marketStatusEstimated ? "*" : ""}
        </span>
      </div>

      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="num text-4xl font-semibold tracking-tight text-ink sm:text-5xl" aria-live="polite">
            {money(p.price, currency)}
          </p>
          <p className="mt-1 text-sm text-muted">
            per {unitLabel(unit)} in {currency}
          </p>
          <p className={`num mt-2 flex items-center gap-1.5 text-base font-medium ${changeColor}`}>
            <span aria-hidden="true">{up ? "▲" : down ? "▼" : "•"}</span>
            {signedMoney(p.change24h, currency)} ({pct(q.change24hPct)})
            <span className="text-sm font-normal text-muted">vs prior close</span>
          </p>
        </div>
        {sparkData.length > 1 && (
          <div className="text-right">
            <Sparkline data={sparkData} color="#b45309" width={180} height={56} />
            <p className="num mt-1 text-xs text-muted">
              3 months {sparkChange !== null ? pct(sparkChange, 1) : ""}
              {spark?.status === "demo" ? " (sample)" : ""}
            </p>
          </div>
        )}
      </div>

      <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-hairline pt-4 sm:grid-cols-4">
        <Stat label="24h High" value={money(p.high24h, currency)} />
        <Stat label="24h Low" value={money(p.low24h, currency)} />
        <Stat label="Prev. close" value={money(p.prevClose, currency)} />
        <Stat
          label="Bid / Ask"
          value={p.bid !== null && p.ask !== null ? `${money(p.bid, currency)} / ${money(p.ask, currency)}` : "n/a"}
        />
      </dl>

      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Price in every unit">
        {(["USD", "BHD"] as Currency[]).flatMap((c) =>
          (["troy_ounce", "gram"] as Unit[]).map((u) => {
            const active = c === currency && u === unit;
            return (
              <div
                key={c + u}
                className={`rounded-lg border px-2.5 py-1.5 ${active ? "border-[#fcd34d] bg-[#fffbeb]" : "border-hairline bg-canvas"}`}
              >
                <p className="text-[10px] font-medium tracking-wide text-muted uppercase">
                  {c} / {unitLabel(u, true)}
                </p>
                <p className="num text-[13px] font-medium text-ink">{money(meta.prices[c][u].price, c)}</p>
              </div>
            );
          }),
        )}
      </div>

      <div className="mt-4 space-y-1.5 border-t border-hairline pt-3 text-xs text-muted">
        <p className="num">
          Source: <span className="text-ink">{spot.provider}</span> · Quote time {clockTime(spot.updatedAt)} ({timeAgo(spot.updatedAt, now)}) · Refreshes every 60s
        </p>
        <p className="num flex flex-wrap items-center gap-1.5">
          <span>
            FX: {fx.rate.toFixed(4)} BHD per USD
            {fx.source === "live" ? ` from ${fx.provider}, as of ${fx.asOf}` : ""}
          </span>
          {fx.source === "peg" ? <PegBadge title={fx.notice} /> : <StatusBadge status={fx.status} title={fx.notice ?? fx.provider} />}
        </p>
        {spot.notice && <p className="text-[#92400e]">{spot.notice}</p>}
      </div>
    </section>
  );
}
