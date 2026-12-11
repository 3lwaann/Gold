"use client";

import { useState } from "react";
import { timeAgo } from "@/lib/format";
import type { Envelope, NewsItem } from "@/lib/types";
import StatusBadge from "./StatusBadge";

type NewsEnvelope = Envelope<NewsItem, { topics: string[]; failedFeeds: string[] }>;

export default function NewsPanel({ news, error }: { news: NewsEnvelope | null; error: string | null }) {
  const [topic, setTopic] = useState("All");
  const topics = ["All", ...(news?.meta?.topics ?? [])];
  const items = (news?.observations ?? []).filter((n) => topic === "All" || n.topic === topic);

  return (
    <section className="card flex h-full min-h-0 flex-col p-5 sm:p-6" aria-labelledby="news-title">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 id="news-title" className="text-base font-semibold text-ink">
            News
          </h2>
          {news && <StatusBadge status={news.status} title={news.notice ?? news.provider} />}
        </div>
        {news && <span className="text-[11px] text-muted">{news.provider} · updated {timeAgo(news.updatedAt)}</span>}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" role="tablist" aria-label="News topic">
        {topics.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={t === topic}
            onClick={() => setTopic(t)}
            className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
              t === topic ? "border-primary bg-primary text-white" : "border-hairline bg-white text-muted hover:text-ink"
            }`}
          >
            {t}
          </button>
        ))}
      </div>
      {!news && !error && (
        <div className="mt-4 space-y-3" aria-busy="true">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-10 animate-pulse rounded bg-[#eef2f7]" />
          ))}
        </div>
      )}
      {error && !news && <p className="mt-4 text-sm text-down">Could not load news: {error}</p>}
      {news?.notice && <p className="mt-3 text-xs text-[#92400e]">{news.notice}</p>}
      <ul className="mt-3 max-h-[440px] divide-y divide-hairline overflow-y-auto pr-1">
        {items.map((n) => (
          <li key={n.link} className="py-2.5">
            <a
              href={n.link}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="text-[14px] leading-snug font-medium text-ink hover:text-primary hover:underline"
            >
              {n.title}
            </a>
            <p className="mt-0.5 text-xs text-muted">
              {n.source}
              {n.publishedAt ? ` · ${timeAgo(n.publishedAt)}` : ""} · {n.topic}
            </p>
          </li>
        ))}
        {news && items.length === 0 && !news.notice && <li className="py-4 text-sm text-muted">No headlines for this topic right now.</li>}
      </ul>
      <p className="mt-auto pt-3 text-[11px] text-muted">Headlines link to the original publishers. Refreshed every 15 minutes.</p>
    </section>
  );
}
