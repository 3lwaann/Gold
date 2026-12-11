"use client";

import { use, useMemo, useState } from "react";
import { browser } from "react-dom";
import { shiftMonths } from "@/lib/analytics";
import type { Currency, Unit } from "@/lib/constants";
import { buildStory } from "@/lib/story";
import type { DataStatus, Envelope, GoldQuote, GoldSpotMeta, MacroSummaryItem, NewsItem, Observation, SeriesMeta, StatusReport } from "@/lib/types";
import { WRAP } from "@/lib/ui";
import { useComparison } from "@/hooks/useComparison";
import { useJson } from "@/hooks/useJson";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { usePortfolio } from "@/hooks/usePortfolio";
import ComparisonChart from "./ComparisonChart";
import DemoBanner from "./DemoBanner";
import GoldPriceCard from "./GoldPriceCard";
import MacroStrip from "./MacroStrip";
import Methodology from "./Methodology";
import NewsPanel from "./NewsPanel";
import Performance from "./Performance";
import Portfolio from "./Portfolio";
import ResearchNotes from "./ResearchNotes";
import StoryPanel from "./StoryPanel";
import TopBar from "./TopBar";

type SpotEnvelope = Envelope<GoldQuote, GoldSpotMeta & { marketStatusEstimated?: boolean }>;
type NewsEnvelope = Envelope<NewsItem, { topics: string[]; failedFeeds: string[] }>;

const RANK: Record<DataStatus, number> = { live: 0, delayed: 1, stale: 2, demo: 3 };
const LABEL: Record<DataStatus, string> = { live: "Live", delayed: "Delayed", stale: "Stale", demo: "Demo Mode" };

const EMPTY_MACRO: MacroSummaryItem[] = [];
const EMPTY_OBS: Observation[] = [];

function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBefore(iso: string, n: number) {
  return new Date(Date.parse(iso + "T00:00:00Z") - n * 86_400_000).toISOString().slice(0, 10);
}

export default function Dashboard() {
  // Live data, saved preferences and the clock only exist in the browser.
  use(browser("The dashboard reads live prices, the current time and saved preferences."));
  const [currency, setCurrency] = useLocalStorage<Currency>("gro.currency", "USD");
  const [unit, setUnit] = useLocalStorage<Unit>("gro.unit", "troy_ounce");
  const [today] = useState(() => isoDay(new Date()));

  const spot = useJson<SpotEnvelope>("/api/gold/spot", 60_000);
  const macro = useJson<Envelope<MacroSummaryItem>>("/api/macro/summary", 15 * 60_000);
  const news = useJson<NewsEnvelope>("/api/news", 15 * 60_000);
  const status = useJson<StatusReport>("/api/status");
  const portfolio = usePortfolio();

  // One daily USD/oz series feeds the sparkline, the performance table and purchase-date prices.
  // It reaches back to cover the earliest purchase, with a few days spare for weekends.
  const floor = daysBefore(today, 400);
  const histStart = portfolio.earliest && daysBefore(portfolio.earliest, 10) < floor ? daysBefore(portfolio.earliest, 10) : floor;
  const daily = useJson<Envelope<Observation, SeriesMeta>>(
    `/api/gold/history?start=${histStart}&freq=daily&currency=USD&unit=troy_ounce`,
    60 * 60_000,
  );
  const dailyObs = daily.data?.observations ?? null;
  const spark = useMemo(() => {
    if (!dailyObs?.length) return EMPTY_OBS;
    const from = shiftMonths(dailyObs[dailyObs.length - 1].date, -3);
    return dailyObs.filter((o) => o.date >= from);
  }, [dailyObs]);

  const comparison = useComparison(currency, unit);

  const spotData = spot.data;
  const macroItems = macro.data?.observations ?? EMPTY_MACRO;
  const price = spotData?.meta?.prices[currency][unit] ?? null;
  const quote = spotData?.observations[0] ?? null;
  const bhdPerUsd = spotData?.meta?.fx.rate ?? 0.376;

  const feeds = useMemo(() => {
    const list: { name: string; status: DataStatus; provider: string }[] = [];
    if (spotData) list.push({ name: "Gold price", status: spotData.status, provider: spotData.provider });
    const hist = daily.data ?? comparison.gold.data;
    if (hist) list.push({ name: "Gold history", status: hist.status, provider: hist.provider });
    for (const m of macroItems) list.push({ name: m.shortLabel, status: m.status, provider: m.provider });
    return list;
  }, [spotData, daily.data, comparison.gold.data, macroItems]);

  const overall: DataStatus | null = feeds.length
    ? feeds.some((f) => f.status === "demo")
      ? "demo"
      : feeds.some((f) => f.status === "stale")
        ? "stale"
        : spotData?.status === "live"
          ? "live"
          : feeds.reduce<DataStatus>((w, f) => (RANK[f.status] > RANK[w] ? f.status : w), "live")
    : null;
  const statusTitle = feeds.map((f) => `${f.name}: ${LABEL[f.status]} (${f.provider})`).join("\n");
  const demoFeeds = [...new Set(feeds.filter((f) => f.status === "demo").map((f) => f.name))];

  const story = useMemo(
    () =>
      buildStory({
        quote,
        price,
        spotStatus: spotData?.status ?? null,
        currency,
        unit,
        macro: macroItems,
        analysis: comparison.analysis,
      }),
    [quote, price, spotData?.status, currency, unit, macroItems, comparison.analysis],
  );
  const storyTime = spotData ? new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null;

  return (
    <>
      <TopBar
        status={overall}
        statusTitle={statusTitle}
        currency={currency}
        unit={unit}
        onCurrency={setCurrency}
        onUnit={setUnit}
      />
      <main className={`${WRAP} space-y-5 py-5 sm:py-6`}>
        <DemoBanner demoFeeds={demoFeeds} keys={status.data?.keys ?? null} />

        <div className="grid gap-5 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-4">
            <GoldPriceCard
              spot={spotData}
              spark={spark}
              sparkDemo={daily.data?.status === "demo"}
              error={spot.error}
              currency={currency}
              unit={unit}
            />
          </div>
          <div className="min-w-0 xl:col-span-8">
            <Portfolio
              store={portfolio}
              spotUsdOz={quote?.priceUsdOz ?? null}
              spotDemo={spotData?.status === "demo"}
              bhdPerUsd={bhdPerUsd}
              currency={currency}
              unit={unit}
              history={dailyObs}
              historyDemo={daily.data?.status === "demo"}
              today={today}
            />
          </div>
        </div>

        <MacroStrip summary={macro.data} error={macro.error} fx={spotData?.meta?.fx ?? null} />

        <div className="grid gap-5 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-8">
            <ComparisonChart c={comparison} currency={currency} unit={unit} />
          </div>
          <div className="grid min-w-0 content-start gap-5 md:grid-cols-2 xl:col-span-4 xl:grid-cols-1">
            <StoryPanel story={story} generatedAt={storyTime} />
            <Performance
              history={dailyObs}
              status={daily.data?.status ?? null}
              provider={daily.data?.provider ?? null}
              bhdPerUsd={bhdPerUsd}
              currency={currency}
              unit={unit}
            />
          </div>
        </div>

        <div className="grid gap-5 xl:grid-cols-12">
          <div className="min-w-0 xl:col-span-7">
            <NewsPanel news={news.data} error={news.error} />
          </div>
          <div className="min-w-0 xl:col-span-5">
            <ResearchNotes analysis={comparison.analysis} />
          </div>
        </div>

        <Methodology status={status.data} />

        <footer className="pt-2 pb-8 text-center text-xs leading-relaxed text-muted">
          <p>Correlation does not imply causation; not financial or investment advice.</p>
          <p className="mt-1">
            Data: API Ninjas, GoldAPI.io, Twelve Data, FRED (Federal Reserve Bank of St. Louis), Frankfurter, Google News RSS. Hover a status label to see its source.
          </p>
        </footer>
      </main>
    </>
  );
}
