import type { StatusReport } from "@/lib/types";

type KeyName = keyof StatusReport["keys"];

/** Which server keys can bring each feed out of Demo Mode. */
function keysFor(feed: string): KeyName[] {
  if (feed === "Gold price") return ["GOLD_API_KEY", "MARKET_DATA_API_KEY"];
  if (feed === "Gold history") return ["MARKET_DATA_API_KEY"];
  return ["FRED_API_KEY"];
}

const Code = ({ children }: { children: string }) => <code className="rounded bg-surface/80 px-1 text-[12px]">{children}</code>;

export default function DemoBanner({
  demoFeeds,
  keys,
  compact = false,
}: {
  demoFeeds: string[];
  keys: StatusReport["keys"] | null;
  compact?: boolean;
}) {
  if (!demoFeeds.length) return null;

  if (compact) {
    const parts = [
      ...demoFeeds.filter((f) => f.startsWith("Gold")).map((f) => f.toLowerCase()),
      ...(demoFeeds.some((f) => !f.startsWith("Gold")) ? ["U.S. indicators"] : []),
    ];
    return (
      <p role="status" className="rounded-xl border border-[var(--demo-line)] bg-[var(--demo-bg)] px-4 py-2.5 text-[15px] text-demo">
        Sample data, not market prices, is shown for: {parts.join(", ")}.{" "}
        <a href="#about" className="font-medium underline underline-offset-2">
          How to fix
        </a>
      </p>
    );
  }

  const groups = new Map<string, { feeds: string[]; names: KeyName[] }>();
  for (const f of demoFeeds) {
    const names = keysFor(f);
    const id = names.join("+");
    const g = groups.get(id) ?? { feeds: [], names };
    g.feeds.push(f);
    groups.set(id, g);
  }

  return (
    <div role="status" className="rounded-xl border border-[var(--demo-line)] bg-[var(--demo-bg)] px-5 py-4 text-[15px] text-demo">
      <p>
        <span className="font-semibold">Sample data is shown for: {demoFeeds.join(", ")}.</span>{" "}
        <span className="text-demo">These are not market prices.</span>
      </p>
      <ul className="mt-2 space-y-1 text-[15px] text-demo">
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
