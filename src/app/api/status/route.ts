import { TTL } from "@/lib/constants";
import { keyStatus } from "@/lib/server/env";
import { rateLimit } from "@/lib/server/respond";
import type { StatusReport } from "@/lib/types";

/** Which keys are configured (booleans only, never values) and the cache TTLs in force. */
export async function GET(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const body: StatusReport = {
    keys: keyStatus(),
    ttlSeconds: { ...TTL },
    serverTime: new Date().toISOString(),
  };
  return Response.json(body, { headers: { "Cache-Control": "no-store" } });
}
