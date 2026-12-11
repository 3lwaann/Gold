import { TTL } from "@/lib/constants";
import { parseRangeParams } from "@/lib/server/params";
import { badRequest, envelopeResponse, rateLimit } from "@/lib/server/respond";
import { goldHistoryEnvelope } from "@/lib/server/services/gold";

export async function GET(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const params = parseRangeParams(new URL(request.url));
  if (typeof params === "string") return badRequest(params);
  const body = await goldHistoryEnvelope(params);
  return envelopeResponse(body, TTL.goldHistory);
}
