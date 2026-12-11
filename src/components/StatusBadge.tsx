import type { DataStatus } from "@/lib/types";

const STYLES: Record<DataStatus, { label: string; dot: string; text: string }> = {
  live: { label: "Live", dot: "bg-[#16a34a]", text: "text-[#15803d]" },
  delayed: { label: "Delayed", dot: "bg-[#94a3b8]", text: "text-muted" },
  stale: { label: "Stale", dot: "bg-[#ea580c]", text: "text-[#c2410c]" },
  demo: { label: "Demo Mode", dot: "bg-[#7c3aed]", text: "text-[#6d28d9]" },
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
        size === "md" ? "rounded-full border border-hairline bg-white px-2.5 py-1 text-xs" : "text-[11px]"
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
    <span title={title} className="inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap text-[#92400e]">
      <span aria-hidden="true" className="size-1.5 rounded-full bg-[#d97706]" />
      {short ? "CBB Peg" : "CBB Peg (0.376 BHD/USD)"}
    </span>
  );
}
