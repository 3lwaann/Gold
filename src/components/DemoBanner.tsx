import type { StatusReport } from "@/lib/types";

export default function DemoBanner({ demoFeeds, keys }: { demoFeeds: string[]; keys: StatusReport["keys"] | null }) {
  if (!demoFeeds.length) return null;
  const missing = keys
    ? (Object.entries(keys) as [string, boolean][]).filter(([k, v]) => !v && (k === "GOLD_API_KEY" || k === "FRED_API_KEY")).map(([k]) => k)
    : [];
  return (
    <div role="status" className="rounded-2xl border border-[#ddd6fe] bg-[#f5f3ff] px-4 py-3 text-sm text-[#4c1d95]">
      <p className="font-semibold">Demo Mode is on for: {demoFeeds.join(", ")}.</p>
      <p className="mt-1 text-[#5b21b6]">
        These panels show simulated sample series, not market data. Add your keys to <code className="rounded bg-white/70 px-1">.env.local</code> and restart the server to load real data.
        {missing.length > 0 && (
          <>
            {" "}Missing: {missing.map((m, i) => (
              <span key={m}>
                <code className="rounded bg-white/70 px-1">{m}</code>
                {i < missing.length - 1 ? ", " : ""}
              </span>
            ))}
            . See README for how to get them.
          </>
        )}
      </p>
    </div>
  );
}
