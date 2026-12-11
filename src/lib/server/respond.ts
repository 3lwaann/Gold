// Response helpers for /api/* routes: envelope JSON, CDN cache headers, per-IP rate limiting.

import type { Envelope } from "../types";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = Number(process.env.API_RATE_LIMIT_PER_MINUTE) || 120;
const hits = new Map<string, number[]>();

function clientId(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "local";
}

/** Sliding-window limiter. Returns a 429 response when the caller is over the limit. */
export function rateLimit(req: Request): Response | null {
  const id = clientId(req);
  const now = Date.now();
  const recent = (hits.get(id) ?? []).filter((t) => now - t < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    hits.set(id, recent);
    const retryAfter = Math.ceil((WINDOW_MS - (now - recent[0])) / 1000);
    return Response.json(
      { error: "Too many requests. Please slow down.", retryAfterSeconds: retryAfter },
      { status: 429, headers: { "Retry-After": String(retryAfter), "Cache-Control": "no-store" } },
    );
  }
  recent.push(now);
  hits.set(id, recent);
  if (hits.size > 5000) {
    for (const [k, v] of hits) if (!v.length || now - v[v.length - 1] > WINDOW_MS) hits.delete(k);
  }
  return null;
}

/** JSON envelope with shared-cache headers matched to the data's TTL. */
export function envelopeResponse<O, M>(body: Envelope<O, M>, ttlSeconds: number): Response {
  const sMaxAge = body.status === "stale" ? Math.min(60, ttlSeconds) : ttlSeconds;
  return Response.json(body, {
    headers: {
      "Cache-Control": `public, max-age=0, s-maxage=${sMaxAge}, stale-while-revalidate=${sMaxAge * 2}`,
    },
  });
}

export function badRequest(message: string): Response {
  return Response.json({ error: message }, { status: 400, headers: { "Cache-Control": "no-store" } });
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function parseDateParam(v: string | null): string | undefined | "invalid" {
  if (v === null || v === "") return undefined;
  if (!DATE_RE.test(v) || Number.isNaN(Date.parse(v + "T00:00:00Z"))) return "invalid";
  return v;
}
