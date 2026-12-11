import { TTL } from "../../constants";
import type { DataStatus, Envelope, NewsItem } from "../../types";
import { cached } from "../cache";
import { configuredFeeds, fetchFeed, mergeNews } from "../providers/news";

export async function newsEnvelope(): Promise<Envelope<NewsItem, { topics: string[]; failedFeeds: string[] }>> {
  const feeds = configuredFeeds();
  const results = await Promise.all(
    feeds.map(async (f) => {
      try {
        const r = await cached(`news:${f.url}`, () => fetchFeed(f), { ttlSeconds: TTL.news, maxStaleSeconds: 24 * 60 * 60 });
        return { feed: f, items: r.value, fresh: r.fresh, fetchedAt: r.fetchedAt };
      } catch {
        return { feed: f, items: [] as NewsItem[], fresh: false, fetchedAt: 0, failed: true };
      }
    }),
  );
  const items = mergeNews(results.map((r) => r.items));
  const failed = results.filter((r) => "failed" in r).map((r) => r.feed.topic);
  const anyStale = results.some((r) => !r.fresh);
  const status: DataStatus = items.length === 0 || anyStale ? "stale" : "live";
  const newest = Math.max(0, ...results.map((r) => r.fetchedAt));
  let notice: string | undefined;
  if (!items.length) notice = "Could not reach the news feeds right now. Headlines will appear when they respond.";
  else if (failed.length) notice = `Some feeds did not respond: ${failed.join(", ")}.`;
  return {
    status,
    provider: process.env.NEWS_RSS_FEEDS ? "Custom RSS feeds" : "Google News RSS",
    updatedAt: new Date(newest || Date.now()).toISOString(),
    observations: items,
    notice,
    meta: { topics: [...new Set(feeds.map((f) => f.topic))], failedFeeds: failed },
  };
}
