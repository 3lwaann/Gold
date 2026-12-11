import { TTL } from "@/lib/constants";
import { envelopeResponse, rateLimit } from "@/lib/server/respond";
import { goldSpotEnvelope } from "@/lib/server/services/gold";

export async function GET(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const body = await goldSpotEnvelope();
  return envelopeResponse(body, TTL.goldSpot);
}
