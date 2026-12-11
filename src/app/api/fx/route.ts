import { TTL } from "@/lib/constants";
import { parseRangeParams } from "@/lib/server/params";
import { badRequest, envelopeResponse, rateLimit } from "@/lib/server/respond";
import { fxEnvelope, getFxLatest } from "@/lib/server/services/fx";

/** GET /api/fx            latest USD/BHD (with peg fallback)
 *  GET /api/fx?start=&end= USD/BHD history */
export async function GET(request: Request) {
  const limited = rateLimit(request);
  if (limited) return limited;
  const url = new URL(request.url);
  if (!url.searchParams.has("start") && !url.searchParams.has("end")) {
    const fx = await getFxLatest();
    return envelopeResponse(
      {
        status: fx.status,
        provider: fx.provider,
        seriesId: "USD/BHD",
        updatedAt: new Date().toISOString(),
        observations: [{ date: fx.asOf, value: fx.rate }],
        notice: fx.notice,
        meta: { source: fx.source },
      },
      TTL.fx,
    );
  }
  const params = parseRangeParams(url);
  if (typeof params === "string") return badRequest(params);
  return envelopeResponse(await fxEnvelope(params.start, params.end), TTL.fx);
}
