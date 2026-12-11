import type { Story } from "@/lib/story";
import { CARD_TITLE } from "@/lib/ui";

export default function StoryPanel({ story, generatedAt }: { story: Story | null; generatedAt: string | null }) {
  return (
    <section className="card flex h-full flex-col p-6" aria-labelledby="story-title">
      <h2 id="story-title" className={CARD_TITLE}>
        Today in brief
      </h2>
      {!story ? (
        <div className="mt-4 space-y-2.5" aria-busy="true">
          <div className="h-6 w-2/3 animate-pulse rounded bg-[#eef2f7]" />
          <div className="h-4 w-full animate-pulse rounded bg-[#eef2f7]" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-[#eef2f7]" />
        </div>
      ) : (
        <div className="mt-3 max-w-[72ch]">
          <p className="text-xl font-semibold tracking-tight text-ink">{story.headline}</p>
          {story.usesDemo && <p className="mt-1 text-sm font-medium text-[#6d28d9]">Some of these figures are sample data.</p>}
          <div className="mt-3 space-y-3 text-base leading-relaxed text-soft">
            {story.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </div>
      )}
      <p className="mt-auto pt-5 text-sm text-muted">
        Written automatically from the numbers on this page{generatedAt ? ` at ${generatedAt}` : ""}. It is not a forecast or advice.
      </p>
    </section>
  );
}
