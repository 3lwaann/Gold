// Small fetch wrapper for upstream APIs: timeout, JSON parsing, and errors that never leak keys.

export class UpstreamError extends Error {
  status?: number;
  retryAfterSeconds?: number;
  constructor(message: string, status?: number, retryAfterSeconds?: number) {
    super(message);
    this.name = "UpstreamError";
    this.status = status;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

const SECRET_PARAMS = /([?&](api_key|apikey|token|key)=)[^&]+/gi;

/** Remove credentials from a URL before it appears in a log or an error message. */
export function redact(url: string): string {
  return url.replace(SECRET_PARAMS, "$1***");
}

export interface FetchOptions {
  headers?: Record<string, string>;
  timeoutMs?: number;
  label: string;
}

export async function fetchText(url: string, opts: FetchOptions): Promise<string> {
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Accept: "application/json, application/xml;q=0.9, */*;q=0.8", ...opts.headers },
      cache: "no-store",
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
    });
  } catch (err) {
    const reason = err instanceof Error && err.name === "TimeoutError" ? "timed out" : "network error";
    throw new UpstreamError(`${opts.label}: ${reason}`);
  }
  const body = await res.text();
  if (res.status === 429) {
    const ra = Number(res.headers.get("retry-after"));
    throw new UpstreamError(`${opts.label}: rate limited (429)`, 429, Number.isFinite(ra) && ra > 0 ? ra : 15 * 60);
  }
  if (!res.ok) {
    // Bad key or plan limits do not fix themselves; wait 6 h before asking again.
    const planError = res.status >= 400 && res.status <= 403;
    throw new UpstreamError(
      `${opts.label}: HTTP ${res.status}${summarize(body)}`,
      res.status,
      planError ? 6 * 60 * 60 : undefined,
    );
  }
  return body;
}

export async function fetchJson<T = unknown>(url: string, opts: FetchOptions): Promise<T> {
  const text = await fetchText(url, opts);
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new UpstreamError(`${opts.label}: response was not valid JSON`);
  }
}

function summarize(body: string): string {
  try {
    const j = JSON.parse(body) as Record<string, unknown>;
    const msg = j.error_message ?? j.message ?? j.error;
    if (typeof msg === "string" && msg) return ` (${redact(msg).slice(0, 160)})`;
  } catch {
    /* not JSON */
  }
  return "";
}

/** Parse a provider number that may arrive as a string. Never turns "." or "" into 0. */
export function num(v: unknown): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v === "string") {
    const t = v.trim();
    if (t === "" || t === ".") return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

export function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function unixToIso(seconds: number): string {
  return new Date(seconds * 1000).toISOString();
}
