import type { DataStatus } from "@/lib/types";

const STYLES: Record<DataStatus, { label: string; dot: string; text: string }> = {
  live: { label: "Live", dot: "bg-up", text: "text-up" },
  delayed: { label: "Delayed", dot: "bg-muted", text: "text-muted" },
  stale: { label: "Stale", dot: "bg-warn", text: "text-warn" },
  demo: { label: "Demo Mode", dot: "bg-demo", text: "text-demo" },
};

/** Quiet provenance label: a coloured dot plus the status word. Hover for the source. */
export default function StatusBadge({
  status,
  label,
  title,
  size = "sm",
}: {
  status: DataStatus;
  label?: string;
  title?: string;
  size?: "sm" | "md";
}) {
  const s = STYLES[status];
  return (
    <span
      title={title}
      className={`inline-flex shrink-0 items-center gap-1.5 font-medium whitespace-nowrap ${s.text} ${
        size === "md" ? "rounded-full border border-hairline bg-surface px-2.5 py-1 text-xs" : "text-[11px]"
      }`}
    >
      <span aria-hidden="true" className={`size-1.5 shrink-0 rounded-full ${s.dot}`} />
      {label ?? s.label}
    </span>
  );
}

/** Neutral label for the official peg so it is never confused with live FX. */
export function PegBadge({ title, short = false }: { title?: string; short?: boolean }) {
  return (
    <span title={title} className="inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap text-warn">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-[var(--series-gold)]" />
      {short ? "CBB Peg" : "CBB Peg (0.376 BHD/USD)"}
    </span>
  );
}
