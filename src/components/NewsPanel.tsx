"use client";

import { useState } from "react";
import { timeAgo } from "@/lib/format";
import type { Envelope, NewsItem } from "@/lib/types";
import { CARD_TITLE, MORE_LINK } from "@/lib/ui";
import StatusBadge from "./StatusBadge";

type NewsEnvelope = Envelope<NewsItem, { topics: string[]; failedFeeds: string[] }>;

const TONES = ["tint-sand", "tint-sage", "tint-sky", "tint-blush", "tint-lilac"];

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
    <section className={compact ? "card flex h-full flex-col p-6" : "flex h-full flex-col"} aria-labelledby={compact ? "news-sum-title" : "news-title"}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <h2 id={compact ? "news-sum-title" : "news-title"} className={compact ? CARD_TITLE : "display text-3xl text-ink sm:text-4xl"}>
            {compact ? "Latest news" : "Gold news"}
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
                t === topic ? "border-pine bg-pine text-pine-ink" : "border-transparent bg-white/70 text-soft hover:bg-white"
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
            <div key={i} className="h-12 animate-pulse rounded bg-tint" />
          ))}
        </div>
      )}
      {error && !news && <p className="mt-4 text-[15px] text-down">Could not load news: {error}</p>}
      {news?.notice && items.length === 0 && <p className="mt-4 text-[15px] text-soft">{news.notice}</p>}
      {news && items.length === 0 && !news.notice && <p className="mt-4 text-[15px] text-muted">No headlines for this topic right now.</p>}

      {items.length > 0 && compact && (
        <ul className="mt-3 grid gap-x-8 md:grid-cols-2">
          {items.map((n) => (
            <Headline key={n.link} n={n} />
          ))}
        </ul>
      )}

      {items.length > 0 && !compact && (
        <div className="mt-5 space-y-4">
          <a
            href={items[0].link}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="card-pine group block p-6 transition-transform hover:-translate-y-0.5 sm:p-8"
          >
            <p className="text-sm font-medium text-gold-fill">
              {items[0].topic ? `${items[0].topic}, ` : ""}
              top story
            </p>
            <p className="display mt-3 max-w-4xl text-2xl leading-tight text-pine-ink sm:text-4xl">{items[0].title}</p>
            <p className="mt-4 text-sm text-pine-muted">
              {items[0].source}
              {items[0].publishedAt ? `, ${timeAgo(items[0].publishedAt)}` : ""}
            </p>
          </a>
          <ul className="grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
            {items.slice(1).map((n) => (
              <li key={n.link}>
                <a
                  href={n.link}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className={`tint ${TONES[Math.max(0, topics.indexOf(n.topic) - 1) % 5]} flex h-full flex-col rounded-2xl p-4 transition-transform hover:-translate-y-0.5`}
                >
                  {n.topic && <span className="mb-2 w-fit rounded-full bg-white/70 px-2.5 py-0.5 text-xs font-medium text-soft">{n.topic}</span>}
                  <span className="text-[15px] leading-snug font-medium text-ink">{n.title}</span>
                  <span className="mt-auto pt-3 text-sm text-muted">
                    {n.source}
                    {n.publishedAt ? `, ${timeAgo(n.publishedAt)}` : ""}
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {!compact && (
        <p className="mt-auto pt-4 text-sm text-muted">
          From Google News. Headlines open the original publisher. Refreshed every 15 minutes.
        </p>
      )}
    </section>
  );
}
