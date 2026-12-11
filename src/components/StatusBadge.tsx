import type { DataStatus } from "@/lib/types";

const STYLES: Record<DataStatus, { label: string; cls: string }> = {
  live: { label: "Live", cls: "bg-[#f0fdf4] text-[#15803d] border-[#bbf7d0]" },
  delayed: { label: "Delayed", cls: "bg-[#eff6ff] text-[#1e3a8a] border-[#bfdbfe]" },
  stale: { label: "Stale", cls: "bg-[#fff7ed] text-[#c2410c] border-[#fed7aa]" },
  demo: { label: "Demo Mode", cls: "bg-[#f5f3ff] text-[#6d28d9] border-[#ddd6fe]" },
};

function Icon({ status }: { status: DataStatus }) {
  const common = { width: 10, height: 10, viewBox: "0 0 10 10", "aria-hidden": true } as const;
  switch (status) {
    case "live":
      return (
        <svg {...common}>
          <circle cx="5" cy="5" r="4" fill="currentColor" />
        </svg>
      );
    case "delayed":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.4">
          <circle cx="5" cy="5" r="4" />
          <path d="M5 2.6V5l1.6 1" strokeLinecap="round" />
        </svg>
      );
    case "stale":
      return (
        <svg {...common}>
          <path d="M5 .8 9.6 9H.4z" fill="currentColor" />
          <path d="M5 3.6v2.6M5 7.3v.4" stroke="#fff" strokeWidth="1.1" strokeLinecap="round" />
        </svg>
      );
    case "demo":
      return (
        <svg {...common} fill="none" stroke="currentColor" strokeWidth="1.3">
          <path d="M3.6 1h2.8M4 1v3L1.4 8.4c-.3.5 0 1.1.6 1.1h6c.6 0 .9-.6.6-1.1L6 4V1" strokeLinejoin="round" />
        </svg>
      );
  }
}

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
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border font-medium whitespace-nowrap ${s.cls} ${
        size === "md" ? "px-2.5 py-1 text-xs" : "px-2 py-0.5 text-[11px]"
      }`}
    >
      <Icon status={status} />
      {label ?? s.label}
    </span>
  );
}

/** Neutral badge for the official peg so it is never confused with live FX. */
export function PegBadge({ title, short = false }: { title?: string; short?: boolean }) {
  return (
    <span
      title={title}
      className="inline-flex items-center gap-1 rounded-full border border-[#fde68a] bg-[#fffbeb] px-2 py-0.5 text-[11px] font-medium whitespace-nowrap text-[#92400e]"
    >
      {short ? "CBB Peg" : "CBB Peg (0.376 BHD/USD)"}
    </span>
  );
}
