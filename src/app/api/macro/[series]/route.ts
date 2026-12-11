import { isMacroSeriesId, MACRO_SERIES, MACRO_SERIES_IDS, TTL } from "@/lib/constants";
import { parseRangeParams } from "@/lib/server/params";
import { badRequest, envelopeResponse, rateLimit } from "@/lib/server/respond";
import { macroEnvelope } from "@/lib/server/services/macro";

/** GET /api/macro/DGS10?start=YYYY-MM-DD&end=YYYY-MM-DD&freq=daily|weekly|monthly */
export async function GET(request: Request, ctx: RouteContext<"/api/macro/[series]">) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const { series } = await ctx.params;
  const id = series.toUpperCase();
  if (!isMacroSeriesId(id)) return badRequest(`Unknown series. Use one of: ${MACRO_SERIES_IDS.join(", ")}`);
  const params = parseRangeParams(new URL(request.url));
  if (typeof params === "string") return badRequest(params);
  const body = await macroEnvelope(id, params);
  const ttl = MACRO_SERIES[id].frequency === "monthly" ? TTL.fredMonthly : TTL.fredDaily;
  return envelopeResponse(body, ttl);
}
