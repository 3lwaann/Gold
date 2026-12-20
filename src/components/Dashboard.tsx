"use client";

import { use, useMemo, useState } from "react";
import { browser } from "react-dom";
import type { Currency, Unit } from "@/lib/constants";
import { buildStory } from "@/lib/story";
import type { DataStatus, Envelope, GoldQuote, GoldSpotMeta, MacroSummaryItem, NewsItem, Observation, SeriesMeta, StatusReport } from "@/lib/types";
import { WRAP } from "@/lib/ui";
import { useComparison } from "@/hooks/useComparison";
import { useJson } from "@/hooks/useJson";
import { useLocalStorage } from "@/hooks/useLocalStorage";
import { usePortfolio } from "@/hooks/usePortfolio";
import { usePortfolioValues } from "@/hooks/usePortfolioValues";
import { useTab } from "@/hooks/useTab";
import ComparisonChart from "./ComparisonChart";
import DemoBanner from "./DemoBanner";
import Drivers from "./Drivers";
import MacroStrip from "./MacroStrip";
import Methodology from "./Methodology";
import MyGoldSummary from "./MyGoldSummary";
import NewsPanel from "./NewsPanel";
import Performance from "./Performance";
import Portfolio from "./Portfolio";
import PriceHero from "./PriceHero";
import Tools from "./Tools";
import ResearchNotes from "./ResearchNotes";
import StoryPanel from "./StoryPanel";
import TopBar from "./TopBar";

type SpotEnvelope = Envelope<GoldQuote, GoldSpotMeta & { marketStatusEstimated?: boolean }>;
type NewsEnvelope = Envelope<NewsItem, { topics: string[]; failedFeeds: string[] }>;

const RANK: Record<DataStatus, number> = { live: 0, delayed: 1, stale: 2, demo: 3 };
const LABEL: Record<DataStatus, string> = { live: "Live", delayed: "Delayed", stale: "Stale", demo: "Demo Mode" };

const EMPTY_MACRO: MacroSummaryItem[] = [];

function isoDay(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function daysBefore(iso: string, n: number) {
  return new Date(Date.parse(iso + "T00:00:00Z") - n * 86_400_000).toISOString().slice(0, 10);
}

function PageTitle({ title, text }: { title: string; text: string }) {
  return (
    <div>
      <h2 className="display text-3xl text-ink sm:text-4xl">{title}</h2>
      <p className="mt-1 text-[15px] text-soft">{text}</p>
    </div>
  );
}

export default function Dashboard() {
  // Live data, saved preferences and the clock only exist in the browser.
  use(browser("The dashboard reads live prices, the current time and saved preferences."));
  const tab = useTab();
  const [currency, setCurrency] = useLocalStorage<Currency>("gro.currency", "USD");
  const [unit, setUnit] = useLocalStorage<Unit>("gro.unit", "troy_ounce");
  const [theme, setTheme] = useLocalStorage<"light" | "dark">("gro.theme", "light");
  const [hidden, setHidden] = useLocalStorage<boolean>("gro.private", false);
  const [today] = useState(() => isoDay(new Date()));

  const spot = useJson<SpotEnvelope>("/api/gold/spot", 60_000);
  const macro = useJson<Envelope<MacroSummaryItem>>("/api/macro/summary", 15 * 60_000);
  const news = useJson<NewsEnvelope>("/api/news", 15 * 60_000);
  const status = useJson<StatusReport>("/api/status");
  const portfolio = usePortfolio();

  // One daily USD/oz series feeds the price chart, the performance table and purchase-date prices.
  // It covers five years, or back to the earliest purchase, with a few days spare for weekends.
  const floor = daysBefore(today, 5 * 366 + 10);
  const histStart = portfolio.earliest && daysBefore(portfolio.earliest, 10) < floor ? daysBefore(portfolio.earliest, 10) : floor;
  const daily = useJson<Envelope<Observation, SeriesMeta>>(
    `/api/gold/history?start=${histStart}&freq=daily&currency=USD&unit=troy_ounce`,
    60 * 60_000,
  );
  const dailyObs = daily.data?.observations ?? null;
  const historyDemo = daily.data?.status === "demo";

  const setDark = (d: boolean) => {
    setTheme(d ? "dark" : "light");
    document.documentElement.dataset.theme = d ? "dark" : "light";
  };

  const comparison = useComparison(currency, unit);

  const spotData = spot.data;
  const spotDemo = spotData?.status === "demo";
  const macroItems = macro.data?.observations ?? EMPTY_MACRO;
  const price = spotData?.meta?.prices[currency][unit] ?? null;
  const quote = spotData?.observations[0] ?? null;
  const bhdPerUsd = spotData?.meta?.fx.rate ?? 0.376;

  const values = usePortfolioValues({
    lots: portfolio.lots,
    spotUsdOz: quote?.priceUsdOz ?? null,
    spotDemo,
    history: dailyObs,
    historyDemo,
    bhdPerUsd,
    currency,
    today,
  });

  const feeds = useMemo(() => {
    const list: { name: string; status: DataStatus; provider: string }[] = [];
    if (spotData) list.push({ name: "Gold price", status: spotData.status, provider: spotData.provider });
    if (daily.data) list.push({ name: "Gold history", status: daily.data.status, provider: daily.data.provider });
    for (const m of macroItems) list.push({ name: m.shortLabel, status: m.status, provider: m.provider });
    return list;
  }, [spotData, daily.data, macroItems]);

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

  // The overview brief sticks to today's figures; chart statistics live on the Markets tab.
  const story = useMemo(
    () =>
      buildStory({
        quote,
        price,
        spotStatus: spotData?.status ?? null,
        currency,
        unit,
        macro: macroItems,
        analysis: null,
      }),
    [quote, price, spotData?.status, currency, unit, macroItems],
  );
  const storyTime = spotData ? new Date().toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }) : null;

  return (
    <>
      <TopBar
        tab={tab}
        status={overall}
        statusTitle={statusTitle}
        currency={currency}
        unit={unit}
        onCurrency={setCurrency}
        onUnit={setUnit}
        dark={theme === "dark"}
        hidden={hidden}
        onDark={setDark}
        onHidden={setHidden}
      />
      <main className={`${WRAP} py-6 sm:py-8 ${hidden ? "private" : ""}`}>
        {tab !== "about" && (
          <div className="mb-6">
            <DemoBanner demoFeeds={demoFeeds} keys={status.data?.keys ?? null} compact />
          </div>
        )}

        {tab === "overview" && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-3">
              <PriceHero spot={spotData} error={spot.error} history={dailyObs} historyDemo={historyDemo} currency={currency} unit={unit} />
            </div>
            <MyGoldSummary summary={values.summary} currency={currency} unit={unit} spotMissing={values.realSpot === null && portfolio.lots.length > 0} />
            <div className="lg:col-span-2">
              <StoryPanel story={story} generatedAt={storyTime} />
            </div>
            <div className="lg:col-span-3">
              <Drivers items={macroItems} />
            </div>
            <Performance
              history={dailyObs}
              status={daily.data?.status ?? null}
              provider={daily.data?.provider ?? null}
              bhdPerUsd={bhdPerUsd}
              currency={currency}
              unit={unit}
            />
            <div className="lg:col-span-2">
              <NewsPanel news={news.data} error={news.error} compact />
            </div>
          </div>
        )}

        {tab === "my-gold" && (
          <Portfolio
            store={portfolio}
            calcs={values.calcs}
            summary={values.summary}
            nowUsdOz={values.realSpot}
            spotDemo={spotDemo}
            historyDemo={historyDemo}
            bhdPerUsd={bhdPerUsd}
            currency={currency}
            unit={unit}
            today={today}
          />
        )}

        {tab === "markets" && (
          <div className="space-y-6">
            <PageTitle title="Markets" text="U.S. interest rates, inflation and the dollar, and how gold has moved with them." />
            <MacroStrip summary={macro.data} error={macro.error} fx={spotData?.meta?.fx ?? null} />
            <ComparisonChart c={comparison} currency={currency} unit={unit} />
            <ResearchNotes analysis={comparison.analysis} />
          </div>
        )}

        {tab === "tools" && (
          <Tools perUnitPrice={price?.price ?? null} unitName={unit === "gram" ? "gram" : "oz"} currency={currency} demo={spotDemo || !price} fineGrams={values.summary.fineGrams} />
        )}

        {tab === "news" && <NewsPanel news={news.data} error={news.error} />}

        {tab === "about" && (
          <div className="space-y-6">
            <PageTitle title="About the data" text="Where every number comes from, and what to do if something shows sample data." />
            <DemoBanner demoFeeds={demoFeeds} keys={status.data?.keys ?? null} />
            <Methodology status={status.data} />
          </div>
        )}

        <footer className="mt-10 border-t border-hairline pt-6 pb-4 text-center text-sm text-muted">
          <p>Correlation does not imply causation; not financial or investment advice.</p>
        </footer>
      </main>
    </>
  );
}
