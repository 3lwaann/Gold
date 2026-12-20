import type { Observation } from "@/lib/types";

/** Tiny inline trend line. Decorative: the value it summarizes is always shown as text nearby. */
export default function Sparkline({
  data,
  color = "var(--muted)",
  width = 120,
  height = 32,
  fluid = false,
}: {
  data: Observation[];
  color?: string;
  width?: number;
  height?: number;
  /** Stretch to the container width. */
  fluid?: boolean;
}) {
  if (data.length < 2) return <div style={{ width: fluid ? "100%" : width, height }} />;
  const vals = data.map((d) => d.value);
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const span = max - min || 1;
  const pad = 2;
  const pts = vals.map((v, i) => {
    const x = pad + (i / (vals.length - 1)) * (width - pad * 2);
    const y = pad + (1 - (v - min) / span) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const [lx, ly] = pts[pts.length - 1].split(",");
  if (fluid) {
    return (
      <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true" className="block">
        <polyline
          points={pts.join(" ")}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          strokeLinejoin="round"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
    );
  }
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" className="block">
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="1.5" strokeLinejoin="round" strokeLinecap="round" />
      <circle cx={lx} cy={ly} r="2.5" fill={color} stroke="#fff" strokeWidth="1" />
    </svg>
  );
}
