"use client";

import { use, useMemo, useState } from "react";
import { browser } from "react-dom";
import type { Currency, Unit } from "@/lib/constants";
import { buildStory } from "@/lib/story";
import type { DataStatus, Envelope, GoldQuote, GoldSpotMeta, MacroSummaryItem, NewsItem, Observation, SeriesMeta, StatusReport } from "@/lib/types";
import { useComparison } from "@/hooks/useComparison";
import { useJson } from "@/hooks/useJson";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import ComparisonChart from "./ComparisonChart";
import DemoBanner from "./DemoBanner";
import GoldPriceCard from "./GoldPriceCard";
import HoldingsCard from "./HoldingsCard";
import KaratCard from "./KaratCard";
import MacroStrip from "./MacroStrip";
import Methodology from "./Methodology";
import NewsPanel from "./NewsPanel";
import ResearchNotes from "./ResearchNotes";
import StoryPanel from "./StoryPanel";
import TopBar from "./TopBar";

type SpotEnvelope = Envelope<GoldQuote, GoldSpotMeta & { marketStatusEstimated?: boolean }>;
type NewsEnvelope = Envelope<NewsItem, { topics: string[]; failedFeeds: string[] }>;

const RANK: Record<DataStatus, number> = { live: 0, delayed: 1, stale: 2, demo: 3 };
const LABEL: Record<DataStatus, string> = { live: "Live", delayed: "Delayed", stale: "Stale", demo: "Demo Mode" };

const EMPTY_MACRO: MacroSummaryItem[] = [];

function threeMonthsAgo() {
  const d = new Date();
  d.setUTCMonth(d.getUTCMonth() - 3);
  return d.toISOString().slice(0, 10);
}

export default function Dashboard() {
  // Live data, saved preferences and the clock only exist in the browser.
  use(browser("The dashboard reads live prices, the current time and saved preferences."));
  const [currency, setCurrency] = useLocalStorage<Currency>("gro.currency", "USD");
  const [unit, setUnit] = useLocalStorage<Unit>("gro.unit", "troy_ounce");

  const spot = useJson<SpotEnvelope>("/api/gold/spot", 60_000);
  const macro = useJson<Envelope<MacroSummaryItem>>("/api/macro/summary", 15 * 60_000);
  const news = useJson<NewsEnvelope>("/api/news", 15 * 60_000);
  const status = useJson<StatusReport>("/api/status");
  const [sparkStart] = useState(threeMonthsAgo);
  const spark = useJson<Envelope<Observation, SeriesMeta>>(
    `/api/gold/history?start=${sparkStart}&freq=daily&currency=${currency}&unit=${unit}`,
    60 * 60_000,
  );
  const comparison = useComparison(currency, unit);

  const spotData = spot.data;
  const macroItems = macro.data?.observations ?? EMPTY_MACRO;
  const price = spotData?.meta?.prices[currency][unit] ?? null;
  const quote = spotData?.observations[0] ?? null;

  const feeds = useMemo(() => {
    const list: { name: string; status: DataStatus; provider: string }[] = [];
    if (spotData) list.push({ name: "Gold price", status: spotData.status, provider: spotData.provider });
    if (comparison.gold.data) list.push({ name: "Gold history", status: comparison.gold.data.status, provider: comparison.gold.data.provider });
    for (const m of macroItems) list.push({ name: m.shortLabel, status: m.status, provider: m.provider });
    return list;
  }, [spotData, comparison.gold.data, macroItems]);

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
  const storyTime = spotData ? new Date().toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" }) : null;

  const pureForKarat = price?.price ?? null;
  const isDemoSpot = spotData?.status === "demo";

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
      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
        <DemoBanner demoFeeds={demoFeeds} keys={status.data?.keys ?? null} />

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <GoldPriceCard spot={spotData} spark={spark.data} error={spot.error} currency={currency} unit={unit} />
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
            <KaratCard pricePure={pureForKarat} currency={currency} unit={unit} isDemo={isDemoSpot} />
            <HoldingsCard
              usdPerOz={quote?.priceUsdOz ?? null}
              bhdPerUsd={spotData?.meta?.fx.rate ?? 0.376}
              currency={currency}
              isDemo={isDemoSpot}
            />
          </div>
        </div>

        <MacroStrip summary={macro.data} error={macro.error} fx={spotData?.meta?.fx ?? null} />

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <StoryPanel story={story} generatedAt={storyTime} />
          </div>
          <div className="lg:col-span-7">
            <NewsPanel news={news.data} error={news.error} />
          </div>
        </div>

        <ComparisonChart c={comparison} currency={currency} unit={unit} />

        <ResearchNotes analysis={comparison.analysis} />

        <Methodology status={status.data} />

        <footer className="pb-8 text-center text-xs leading-relaxed text-muted">
          <p>Correlation does not imply causation; not financial or investment advice.</p>
          <p className="mt-1">
            Data: API Ninjas, GoldAPI.io, Twelve Data, FRED (Federal Reserve Bank of St. Louis), Frankfurter, Google News RSS. Each panel names the source it used.
          </p>
        </footer>
      </main>
    </>
  );
}
