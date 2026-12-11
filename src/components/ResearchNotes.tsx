"use client";

import { describeStrength } from "@/lib/analytics";
import type { MacroSeriesId } from "@/lib/constants";
import { changeText, num, pct, shortDate } from "@/lib/format";
import type { ComparisonAnalysis } from "@/lib/story";
import { useLocalStorage } from "@/hooks/useLocalStorage";

const CONTEXT: Record<MacroSeriesId, string[]> = {
  DFII10: [
    "Real yields are the inflation-adjusted return on 10-year Treasuries. Gold pays no interest, so higher real yields raise the cost of holding it.",
    "Many studies found a strong inverse link from the mid-2000s to about 2021. Since 2022 gold has often risen alongside high real yields, a break commonly linked to heavy central-bank buying.",
  ],
  DGS10: [
    "Nominal yields combine real yields and expected inflation. Rising inflation expectations can lift both yields and gold, so this link is usually looser than the real-yield link.",
  ],
  DFF: [
    "The policy rate moves in steps, so daily correlations are noisy. Gold tends to react to expected future rates more than to the current rate.",
  ],
  FEDFUNDS: [
    "Monthly averages smooth out policy steps. Compare with month-end gold and expect few data points over short windows.",
  ],
  CPI_YOY: [
    "Gold is often called an inflation hedge, but the link is uneven over months and years. CPI is monthly and released about two weeks after the month ends.",
    "YoY inflation is computed here from the CPIAUCSL index, so revisions to the index flow through automatically.",
  ],
  DOLLAR: [
    "Gold is priced in dollars. A stronger dollar tends to make gold dearer for other buyers, which can weigh on demand.",
    "ICE DXY is weighted heavily to the euro. The Fed's DTWEXBGS covers a broad basket of trade partners. They are different indexes, so do not mix them in one study.",
  ],
};

export default function ResearchNotes({ analysis }: { analysis: ComparisonAnalysis | null }) {
  const [notes, setNotes] = useLocalStorage<string>("gro.notes", "");
  const a = analysis;
  const demo = a && (a.goldStatus === "demo" || a.compStatus === "demo");

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="notes-title">
      <h2 id="notes-title" className="text-base font-semibold text-ink">
        Research notes
      </h2>
      <div className="mt-2 rounded-lg border border-[#fde68a] bg-[#fffbeb] px-3 py-2 text-sm font-medium text-[#92400e]">
        Correlation does not imply causation; not financial or investment advice.
      </div>

      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">What the current chart shows</h3>
          {!a ? (
            <p className="mt-2 text-sm text-muted">Waiting for chart data...</p>
          ) : (
            <ul className="num mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#334155]">
              <li>
                Window: {shortDate(a.start)} to {shortDate(a.end)} ({a.windowLabel}), sampled {a.freq}.
              </li>
              <li>
                Gold {a.goldChangePct !== null ? pct(a.goldChangePct, 1) : "n/a"}; {a.compareLabel}{" "}
                {changeText(a.compChange, a.compChangeUnit)}.
              </li>
              {a.rChanges !== null && (
                <li>
                  {a.freq.charAt(0).toUpperCase() + a.freq.slice(1)} changes: r = {num(a.rChanges)} ({describeStrength(a.rChanges)}), n = {a.nChanges}.
                </li>
              )}
              {a.rLevels !== null && (
                <li>
                  Levels: r = {num(a.rLevels)}, n = {a.n}. Level correlations between trending series are often spurious, so the changes figure is the better guide.
                </li>
              )}
              {a.n > 0 && a.n < 30 && <li>Small sample. Try a longer window before drawing conclusions.</li>}
              {demo && <li className="text-[#6d28d9]">Simulated data is in use, so these numbers are placeholders.</li>}
            </ul>
          )}
          {a && (
            <>
              <h3 className="mt-5 text-xs font-semibold tracking-wide text-muted uppercase">Context for {a.compareLabel}</h3>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-[#334155]">
                {CONTEXT[a.compareId].map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
            </>
          )}
        </div>
        <div className="flex flex-col">
          <label htmlFor="my-notes" className="text-xs font-semibold tracking-wide text-muted uppercase">
            My notes
          </label>
          <textarea
            id="my-notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            rows={9}
            placeholder="Write down what you notice, questions to check, or sources to read. Saved only in this browser."
            className="mt-2 w-full flex-1 resize-y rounded-xl border border-hairline bg-canvas px-3 py-2 text-sm leading-relaxed text-ink placeholder:text-[#94a3b8] focus:border-primary focus:bg-white focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}
