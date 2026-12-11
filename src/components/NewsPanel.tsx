"use client";

import { useState } from "react";
import { timeAgo } from "@/lib/format";
import type { Envelope, NewsItem } from "@/lib/types";
import { CARD_TITLE, MORE_LINK } from "@/lib/ui";
import StatusBadge from "./StatusBadge";

type NewsEnvelope = Envelope<NewsItem, { topics: string[]; failedFeeds: string[] }>;

function Headline({ n }: { n: NewsItem }) {
  return (
    <li className="border-t border-hairline py-3">
      <a
        href={n.link}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="text-[15px] leading-snug font-medium text-ink hover:text-primary hover:underline"
      >
        {n.title}
      </a>
      <p className="mt-1 text-sm text-muted">
        {n.source}
        {n.publishedAt ? ` · ${timeAgo(n.publishedAt)}` : ""}
      </p>
    </li>
  );
}

/**
 * Gold-related headlines. `compact` shows the latest few for the overview;
 * the full version adds topic filters and lists everything.
 */
export default function NewsPanel({
  news,
  error,
  compact = false,
}: {
  news: NewsEnvelope | null;
  error: string | null;
  compact?: boolean;
}) {
  const [topic, setTopic] = useState("All");
  const topics = ["All", ...(news?.meta?.topics ?? [])];
  const all = news?.observations ?? [];
  const items = compact ? all.slice(0, 8) : all.filter((n) => topic === "All" || n.topic === topic);

  return (
    <section className="card flex h-full flex-col p-6" aria-labelledby={compact ? "news-sum-title" : "news-title"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id={compact ? "news-sum-title" : "news-title"} className={CARD_TITLE}>
            {compact ? "Latest news" : "News"}
          </h2>
          {news && news.status !== "delayed" && news.status !== "live" && <StatusBadge status={news.status} title={news.notice ?? news.provider} />}
        </div>
        {compact ? (
          <a href="#news" className={MORE_LINK}>
            All news
          </a>
        ) : (
          news && <span className="text-sm text-muted">Updated {timeAgo(news.updatedAt)}</span>
        )}
      </div>

      {!compact && (
        <div className="mt-4 flex flex-wrap gap-2" role="tablist" aria-label="News topic">
          {topics.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              aria-selected={t === topic}
              onClick={() => setTopic(t)}
              className={`rounded-full border px-3 py-1.5 text-sm font-medium transition-colors ${
                t === topic ? "border-ink bg-ink text-white" : "border-hairline bg-white text-soft hover:border-[#cbd5e1]"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      )}

      {!news && !error && (
        <div className="mt-4 space-y-3" aria-busy="true">
          {Array.from({ length: compact ? 4 : 8 }).map((_, i) => (
            <div key={i} className="h-12 animate-pulse rounded bg-[#eef2f7]" />
          ))}
        </div>
      )}
      {error && !news && <p className="mt-4 text-[15px] text-down">Could not load news: {error}</p>}
      {news?.notice && items.length === 0 && <p className="mt-4 text-[15px] text-soft">{news.notice}</p>}
      {news && items.length === 0 && !news.notice && <p className="mt-4 text-[15px] text-muted">No headlines for this topic right now.</p>}

      {items.length > 0 && (
        <ul className={`mt-3 grid gap-x-8 ${compact ? "md:grid-cols-2" : "md:grid-cols-2 2xl:grid-cols-3"}`}>
          {items.map((n) => (
            <Headline key={n.link} n={n} />
          ))}
        </ul>
      )}

      {!compact && (
        <p className="mt-auto pt-4 text-sm text-muted">
          From Google News. Headlines open the original publisher. Refreshed every 15 minutes.
        </p>
      )}
    </section>
  );
}
