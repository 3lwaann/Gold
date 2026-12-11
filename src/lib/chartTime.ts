/** Axis label for a timestamp, coarser for longer spans. */
export function tickDate(t: number, spanDays: number) {
  const d = new Date(t);
  if (spanDays > 3 * 365) return d.toLocaleDateString("en-US", { year: "numeric", timeZone: "UTC" });
  if (spanDays > 120) return d.toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" });
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
}

/** Evenly spaced calendar ticks: years for long spans, months for medium ones. */
export function timeTicks(min: number, max: number): number[] | undefined {
  const spanDays = (max - min) / 86_400_000;
  if (spanDays <= 120) return undefined;
  const ticks: number[] = [];
  const start = new Date(min);
  if (spanDays > 3 * 365) {
    const years = spanDays / 365;
    const step = years > 40 ? 10 : years > 20 ? 5 : years > 10 ? 2 : 1;
    let y = Math.ceil(start.getUTCFullYear() / step) * step;
    for (; ; y += step) {
      const t = Date.UTC(y, 0, 1);
      if (t > max) break;
      if (t >= min) ticks.push(t);
    }
  } else {
    const months = spanDays / 30.4;
    const step = months > 24 ? 6 : months > 10 ? 3 : 1;
    const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
    while (d.getUTCMonth() % step !== 0) d.setUTCMonth(d.getUTCMonth() + 1);
    for (; d.getTime() <= max; d.setUTCMonth(d.getUTCMonth() + step)) ticks.push(d.getTime());
  }
  return ticks.length >= 2 ? ticks : undefined;
}
