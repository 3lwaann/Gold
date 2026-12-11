import type { ReactNode } from "react";
import type { StatusReport } from "@/lib/types";
import StatusBadge from "./StatusBadge";

function ttl(s: number | undefined) {
  if (s === undefined) return "n/a";
  if (s < 3600) return `${Math.round(s / 60) || 1} min`;
  if (s < 86400) return `${Math.round(s / 3600)} h`;
  return `${Math.round(s / 86400)} days`;
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <div className="mt-1.5 space-y-1.5 text-sm leading-relaxed text-[#334155]">{children}</div>
    </div>
  );
}

const Code = ({ children }: { children: ReactNode }) => (
  <code className="num rounded bg-[#f1f5f9] px-1 py-0.5 text-[12.5px] text-ink">{children}</code>
);

export default function Methodology({ status }: { status: StatusReport | null }) {
  const t = status?.ttlSeconds;
  const keys = status?.keys;
  const keyRow = (name: keyof StatusReport["keys"], use: string) => (
    <tr className="border-t border-hairline" key={name}>
      <td className="py-1.5 pr-3">
        <Code>{name}</Code>
      </td>
      <td className="py-1.5 pr-3 text-muted">{use}</td>
      <td className="py-1.5 text-right">
        {keys ? (
          keys[name] ? (
            <span className="text-xs font-medium text-up">Set</span>
          ) : (
            <span className="text-xs font-medium text-muted">Not set</span>
          )
        ) : (
          "..."
        )}
      </td>
    </tr>
  );

  return (
    <details className="card group" id="methodology">
      <summary className="flex items-center justify-between gap-3 px-5 py-4 sm:px-6">
        <span>
          <span className="block text-base font-semibold text-ink">Methodology</span>
          <span className="block text-xs text-muted">Sources, status labels, keys, caching and how each number is computed.</span>
        </span>
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" className="shrink-0 text-muted transition-transform group-open:rotate-180">
          <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </summary>

      <div className="grid gap-6 border-t border-hairline px-5 py-5 sm:px-6 md:grid-cols-2 2xl:grid-cols-3">
        <Block title="Status badges">
          <ul className="space-y-1.5">
            <li className="flex items-start gap-2">
              <StatusBadge status="live" /> Real-time quote less than 5 minutes old.
            </li>
            <li className="flex items-start gap-2">
              <StatusBadge status="delayed" /> Official end-of-day or monthly data (FRED, Frankfurter), or a quote older than 5 minutes.
            </li>
            <li className="flex items-start gap-2">
              <StatusBadge status="stale" /> The provider failed. Last good data from cache is shown (up to 7 days).
            </li>
            <li className="flex items-start gap-2">
              <StatusBadge status="demo" /> Simulated sample series, because a key is missing or no provider answered.
            </li>
          </ul>
        </Block>

        <Block title="API keys on this server">
          <table className="w-full text-sm">
            <tbody>
              {keyRow("GOLD_API_KEY", "API Ninjas gold price")}
              {keyRow("FRED_API_KEY", "FRED macro series")}
              {keyRow("GOLDAPI_IO_KEY", "GoldAPI.io backup spot")}
              {keyRow("MARKET_DATA_API_KEY", "Twelve Data: gold quote and history, ICE DXY")}
            </tbody>
          </table>
          <p className="text-xs text-muted">Keys stay on the server. The browser only sees whether each one is set.</p>
        </Block>

        <Block title="Units and currency">
          <p>
            1 troy ounce = <Code>31.1034768 g</Code> exactly. Price per gram = price per ounce / 31.1034768.
          </p>
          <p>
            BHD prices = USD price × USD/BHD rate. The server reads the live rate from Frankfurter. If that fails or BHD is missing, it uses the Central Bank of Bahrain peg of <Code>0.376 BHD per USD</Code> and labels it <span className="font-medium">CBB Peg</span>.
          </p>
          <p>Every spot response carries all four combinations (USD or BHD, per ounce or per gram), so switching never triggers a new price call.</p>
          <p>Karat values use purity = karat / 24. Retail prices add making charges and premiums.</p>
          <p>My gold: value today = pure grams × today&apos;s 24K price. Cost is the price you entered, converted at the current rate, or the gold market value on the purchase date if you left it empty. Break-even = total cost / pure grams. Purchases stay in this browser only.</p>
        </Block>

        <Block title="FRED data hygiene">
          <p>
            FRED marks missing or holiday points with <Code>&quot;.&quot;</Code>. These are dropped and counted, never turned into 0.
          </p>
          <p>
            Daily change for yields in basis points: <Code>(latest − previous) × 100</Code>.
          </p>
          <p>
            CPI YoY: <Code>((CPI[t] − CPI[t−12]) / CPI[t−12]) × 100</Code> from CPIAUCSL, fetched from 13 months before the start date so every month has a value a year earlier.
          </p>
          <p>
            The dollar panel names its series. <Code>DXY</Code> is ICE&apos;s index (needs a market-data key). <Code>DTWEXBGS</Code> is the Fed&apos;s broad trade-weighted index, used as the free fallback.
          </p>
        </Block>

        <Block title="Correlation method">
          <p>Pearson r is computed on dates both series share. Daily series are matched as-of (the latest value within 5 days). Monthly series are matched to the same month&apos;s closing gold price.</p>
          <p>Windows up to about 13 months use daily data. Longer windows use weekly closes (last value of each week). Very long windows use month-end values.</p>
          <p>Two figures are shown: r on levels, and r on period changes (log returns for gold and the dollar index, differences for rates). Trending series can show high level correlations by chance, so changes are the better guide.</p>
          <p>Base = 100 rebases both series to 100 on the first shared date. It is undefined when a series is zero or negative (for example real yields in 2020 to 2021), so the chart switches to dual axes.</p>
        </Block>

        <Block title="Caching and rate limits">
          <table className="num w-full text-sm">
            <tbody>
              {[
                ["Gold spot (API Ninjas)", t?.goldSpot],
                ["Gold spot (GoldAPI.io backup)", t?.goldApiIo],
                ["Gold history", t?.goldHistory],
                ["USD/BHD", t?.fx],
                ["FRED daily series", t?.fredDaily],
                ["FRED monthly series", t?.fredMonthly],
                ["Dollar index", t?.dollar],
                ["News feeds", t?.news],
              ].map(([label, v]) => (
                <tr key={label as string} className="border-t border-hairline">
                  <td className="py-1 pr-3 text-muted">{label}</td>
                  <td className="py-1 text-right text-ink">{ttl(v as number | undefined)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>All upstream calls run on the server and are shared by every visitor. Concurrent requests are merged into one call. After a failure the server waits {ttl(t?.failureCooldown)} (or the provider&apos;s Retry-After) before trying again, and serves the last good data meanwhile. Each visitor is limited to 120 API requests per minute.</p>
        </Block>

        <Block title="Known limits">
          <p>FRED removed the LBMA gold fixing series from its database. The app still tries the series set in <Code>FRED_GOLD_SERIES_ID</Code> as a last resort, and moves on if it is gone.</p>
          <p>API Ninjas spot and historical bars need a paid plan. On the free plan the app uses the Twelve Data XAU/USD quote, or API Ninjas&apos; free gold futures price. Long gold history comes from Twelve Data if <Code>MARKET_DATA_API_KEY</Code> is set, otherwise Demo Mode.</p>
          <p>Free-tier gold quotes can lag by about 15 minutes. The badge switches to Delayed when the quote is over 5 minutes old.</p>
        </Block>

        <Block title="News">
          <p>Headlines come from public Google News RSS search feeds for gold, central banks, the Fed, the dollar and the Gulf. Set <Code>NEWS_RSS_FEEDS</Code> to use your own feeds. Only http and https links are shown.</p>
        </Block>
      </div>
    </details>
  );
}
