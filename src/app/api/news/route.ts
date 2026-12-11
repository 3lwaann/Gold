import { TTL } from "@/lib/constants";
import { envelopeResponse, rateLimit } from "@/lib/server/respond";
import { newsEnvelope } from "@/lib/server/services/news";

export async function GET(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  return envelopeResponse(await newsEnvelope(), TTL.news);
}
