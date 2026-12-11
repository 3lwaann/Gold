import type { StatusReport } from "@/lib/types";

type KeyName = keyof StatusReport["keys"];

/** Which server keys can bring each feed out of Demo Mode. */
function keysFor(feed: string): KeyName[] {
  if (feed === "Gold price") return ["GOLD_API_KEY", "MARKET_DATA_API_KEY"];
  if (feed === "Gold history") return ["MARKET_DATA_API_KEY"];
  return ["FRED_API_KEY"];
}

const Code = ({ children }: { children: string }) => <code className="rounded bg-white/80 px-1 text-[12px]">{children}</code>;

export default function DemoBanner({ demoFeeds, keys }: { demoFeeds: string[]; keys: StatusReport["keys"] | null }) {
  if (!demoFeeds.length) return null;

  const groups = new Map<string, { feeds: string[]; names: KeyName[] }>();
  for (const f of demoFeeds) {
    const names = keysFor(f);
    const id = names.join("+");
    const g = groups.get(id) ?? { feeds: [], names };
    g.feeds.push(f);
    groups.set(id, g);
  }

  return (
    <div role="status" className="rounded-xl border border-[#ddd6fe] bg-[#faf8ff] px-4 py-3 text-sm text-[#4c1d95]">
      <p>
        <span className="font-semibold">Sample data is shown for: {demoFeeds.join(", ")}.</span>{" "}
        <span className="text-[#5b21b6]">These are not market prices.</span>
      </p>
      <ul className="mt-1 space-y-0.5 text-[13px] text-[#5b21b6]">
        {[...groups.values()].map(({ feeds, names }) => {
          const set = keys ? names.filter((n) => keys[n]) : [];
          return (
            <li key={names.join("+")}>
              {feeds.join(", ")}:{" "}
              {set.length > 0 ? (
                <>
                  <Code>{set.join(", ")}</Code> is set, but the provider did not return data. Check the key value (no quotes or spaces) and redeploy.
                </>
              ) : (
                <>
                  add{" "}
                  {names.map((n, i) => (
                    <span key={n}>
                      {i > 0 ? " or " : ""}
                      <Code>{n}</Code>
                    </span>
                  ))}{" "}
                  in your host&apos;s environment variables (or <Code>.env.local</Code>), then redeploy.
                </>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
