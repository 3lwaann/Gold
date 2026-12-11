"use client";

export interface SegOption<T extends string> {
  value: T;
  label: string;
  title?: string;
}

export default function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
  size = "md",
}: {
  options: SegOption<T>[];
  value: T;
  onChange: (v: T) => void;
  label: string;
  size?: "sm" | "md";
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-lg bg-[#eef2f7] p-0.5">
      {options.map((o) => {
        const active = o.value === value;
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            aria-checked={active}
            title={o.title}
            onClick={() => onChange(o.value)}
            className={`rounded-md font-medium whitespace-nowrap transition-colors ${
              size === "sm" ? "px-2 py-1 text-xs" : "px-3 py-1.5 text-[13px]"
            } ${active ? "bg-white text-ink shadow-[0_1px_2px_rgba(15,23,42,0.08)]" : "text-muted hover:text-ink"}`}
          >
            {o.label}
          </button>
        );
      })}
    </div>
  );
}
