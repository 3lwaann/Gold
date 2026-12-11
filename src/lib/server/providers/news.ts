// Gold and macro headlines from public RSS feeds (no key). Default: Google News search feeds.

import { XMLParser } from "fast-xml-parser";
import type { NewsItem } from "../../types";
import { env } from "../env";
import { fetchText, UpstreamError } from "../http";

export interface Feed {
  topic: string;
  url: string;
}

const gnews = (q: string) =>
  `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-US&gl=US&ceid=US:en`;

export const DEFAULT_FEEDS: Feed[] = [
  { topic: "Gold market", url: gnews('"gold price" OR "gold prices" when:3d') },
  { topic: "Central banks", url: gnews('"central bank" gold reserves OR buying when:7d') },
  { topic: "Fed & rates", url: gnews('"Federal Reserve" rates OR inflation OR Treasury yields when:3d') },
  { topic: "Dollar", url: gnews('"dollar index" OR "U.S. dollar" when:3d') },
  { topic: "Gulf", url: gnews("gold Bahrain OR Gulf OR GCC when:14d") },
];

export function configuredFeeds(): Feed[] {
  const custom = env.NEWS_RSS_FEEDS;
  if (!custom) return DEFAULT_FEEDS;
  return custom
    .split(",")
    .map((u) => u.trim())
    .filter((u) => /^https:\/\//i.test(u))
    .map((url) => ({ topic: hostOf(url), url }));
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "News";
  }
}

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: "@_", processEntities: true });

function text(v: unknown): string {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (v && typeof v === "object" && "#text" in v) return String((v as Record<string, unknown>)["#text"]);
  return "";
}

function safeLink(v: string): string | null {
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Parse RSS 2.0 or Atom XML into headlines. */
export function parseRss(xml: string, topic: string): NewsItem[] {
  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch {
    throw new UpstreamError(`RSS ${topic}: invalid XML`);
  }
  const rss = doc.rss as Record<string, unknown> | undefined;
  const channel = rss?.channel as Record<string, unknown> | undefined;
  const feed = doc.feed as Record<string, unknown> | undefined;
  const raw = (channel?.item ?? feed?.entry ?? []) as unknown;
  const items = (Array.isArray(raw) ? raw : [raw]).filter(Boolean) as Record<string, unknown>[];
  const channelTitle = text(channel?.title ?? feed?.title);

  const out: NewsItem[] = [];
  for (const it of items) {
    let title = text(it.title).trim();
    const linkField = it.link as unknown;
    const linkRaw =
      typeof linkField === "string"
        ? linkField
        : linkField && typeof linkField === "object"
          ? String((linkField as Record<string, unknown>)["@_href"] ?? "")
          : "";
    const link = safeLink(linkRaw);
    if (!title || !link) continue;
    const source = text(it.source).trim() || channelTitle || hostOf(link);
    // Google News appends " - Source" to titles.
    if (source && title.endsWith(` - ${source}`)) title = title.slice(0, -(source.length + 3));
    const dateRaw = text(it.pubDate ?? it.published ?? it.updated);
    const t = Date.parse(dateRaw);
    out.push({
      title: decodeEntities(title),
      link,
      source: decodeEntities(source),
      publishedAt: Number.isNaN(t) ? "" : new Date(t).toISOString(),
      topic,
    });
  }
  return out;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

export async function fetchFeed(feed: Feed): Promise<NewsItem[]> {
  const xml = await fetchText(feed.url, {
    label: `RSS ${feed.topic}`,
    headers: { Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" },
  });
  return parseRss(xml, feed.topic);
}

/** Merge feeds, drop duplicate stories, newest first. */
export function mergeNews(lists: NewsItem[][], limit = 40): NewsItem[] {
  const seen = new Set<string>();
  const all: NewsItem[] = [];
  for (const list of lists) {
    for (const n of list) {
      const key = n.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      if (seen.has(key) || seen.has(n.link)) continue;
      seen.add(key);
      seen.add(n.link);
      all.push(n);
    }
  }
  all.sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || ""));
  return all.slice(0, limit);
}
