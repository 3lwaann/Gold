// In-memory TTL cache with request coalescing, stale fallback and failure cooldown.
// It lives in the server process, so every visitor shares one upstream call per TTL.

import { TTL } from "../constants";
import { UpstreamError } from "./http";

interface Entry<T> {
  value?: T;
  fetchedAt?: number;
  expiresAt?: number;
  lastError?: string;
  cooldownUntil?: number;
  inflight?: Promise<T>;
}

export interface CacheResult<T> {
  value: T;
  fetchedAt: number;
  /** False when the upstream failed and the last good value is being served. */
  fresh: boolean;
  error?: string;
}

const store = new Map<string, Entry<unknown>>();

export interface CacheOptions {
  ttlSeconds: number;
  cooldownSeconds?: number;
  maxStaleSeconds?: number;
}

export async function cached<T>(
  key: string,
  loader: () => Promise<T>,
  opts: CacheOptions,
): Promise<CacheResult<T>> {
  const now = Date.now();
  let entry = store.get(key) as Entry<T> | undefined;
  if (!entry) {
    entry = {};
    store.set(key, entry);
  }

  if (entry.value !== undefined && entry.expiresAt && now < entry.expiresAt) {
    return { value: entry.value, fetchedAt: entry.fetchedAt!, fresh: true };
  }

  const maxStaleMs = (opts.maxStaleSeconds ?? TTL.maxStale) * 1000;
  const staleOk = () =>
    entry!.value !== undefined && entry!.fetchedAt !== undefined && now - entry!.fetchedAt <= maxStaleMs;

  // Upstream failed recently: do not hammer it. Serve stale or repeat the error.
  if (entry.cooldownUntil && now < entry.cooldownUntil) {
    if (staleOk()) {
      return { value: entry.value!, fetchedAt: entry.fetchedAt!, fresh: false, error: entry.lastError };
    }
    throw new UpstreamError(entry.lastError ?? "Upstream unavailable (cooling down)");
  }

  if (!entry.inflight) {
    const e = entry;
    e.inflight = loader()
      .then((value) => {
        e.value = value;
        e.fetchedAt = Date.now();
        e.expiresAt = e.fetchedAt + opts.ttlSeconds * 1000;
        e.lastError = undefined;
        e.cooldownUntil = undefined;
        return value;
      })
      .catch((err: unknown) => {
        e.lastError = err instanceof Error ? err.message : String(err);
        const retryAfter = err instanceof UpstreamError ? err.retryAfterSeconds : undefined;
        const cooldown = retryAfter ?? opts.cooldownSeconds ?? TTL.failureCooldown;
        e.cooldownUntil = Date.now() + cooldown * 1000;
        throw err;
      })
      .finally(() => {
        e.inflight = undefined;
      });
  }

  try {
    const value = await entry.inflight!;
    return { value, fetchedAt: entry.fetchedAt!, fresh: true };
  } catch (err) {
    if (staleOk()) {
      return {
        value: entry.value!,
        fetchedAt: entry.fetchedAt!,
        fresh: false,
        error: err instanceof Error ? err.message : String(err),
      };
    }
    throw err;
  }
}

/** Test helper. */
export function __resetCache() {
  store.clear();
}
