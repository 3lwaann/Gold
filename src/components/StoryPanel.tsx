import type { Story } from "@/lib/story";

export default function StoryPanel({ story, generatedAt }: { story: Story | null; generatedAt: string | null }) {
  return (
    <section className="card flex h-full flex-col p-5 sm:p-6" aria-labelledby="story-title">
      <p className="text-[11px] font-semibold tracking-wider text-gold uppercase">Today&apos;s gold story</p>
      {!story ? (
        <div className="mt-3 space-y-2" aria-busy="true">
          <div className="h-6 w-3/4 animate-pulse rounded bg-[#eef2f7]" />
          <div className="h-4 w-full animate-pulse rounded bg-[#eef2f7]" />
          <div className="h-4 w-5/6 animate-pulse rounded bg-[#eef2f7]" />
        </div>
      ) : (
        <>
          <h2 id="story-title" className="mt-1.5 text-xl font-semibold tracking-tight text-ink">
            {story.headline}
          </h2>
          {story.usesDemo && (
            <p className="mt-2 rounded-lg bg-[#f5f3ff] px-3 py-1.5 text-xs font-medium text-[#6d28d9]">
              Parts of this story use simulated sample data. Add API keys for real figures.
            </p>
          )}
          <div className="num mt-3 space-y-2.5 text-[15px] leading-relaxed text-[#334155]">
            {story.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
        </>
      )}
      <p className="mt-auto pt-4 text-[11px] text-muted">
        Written automatically from the figures on this page{generatedAt ? ` at ${generatedAt}` : ""}. It describes data; it is not a forecast or advice.
      </p>
    </section>
  );
}
