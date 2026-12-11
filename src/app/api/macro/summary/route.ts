import { TTL } from "@/lib/constants";
import type { DataStatus } from "@/lib/types";
import { envelopeResponse, rateLimit } from "@/lib/server/respond";
import { macroSummary } from "@/lib/server/services/macro";

const RANK: Record<DataStatus, number> = { live: 0, delayed: 1, stale: 2, demo: 3 };

/** Latest value, change and sparkline for every macro indicator in one call. */
export async function GET(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const items = await macroSummary();
  const worst = items.reduce<DataStatus>((w, i) => (RANK[i.status] > RANK[w] ? i.status : w), "live");
  const providers = [...new Set(items.map((i) => i.provider))].join(", ");
  return envelopeResponse(
    {
      status: worst,
      provider: providers,
      updatedAt: new Date().toISOString(),
      observations: items,
    },
    TTL.fredDaily,
  );
}
