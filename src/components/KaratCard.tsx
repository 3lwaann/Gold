import { KARATS, type Currency, type Unit } from "@/lib/constants";
import { money, unitLabel } from "@/lib/format";

export default function KaratCard({
  pricePure,
  currency,
  unit,
  isDemo,
}: {
  pricePure: number | null;
  currency: Currency;
  unit: Unit;
  isDemo: boolean;
}) {
  return (
    <section className="card p-5" aria-labelledby="karat-title">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="karat-title" className="text-sm font-semibold text-ink">
          Melt value by karat
        </h2>
        <span className="text-xs text-muted">
          per {unitLabel(unit)}, {currency}
          {isDemo ? " (sample)" : ""}
        </span>
      </div>
      <table className="mt-3 w-full text-sm">
        <thead>
          <tr className="text-left text-[11px] tracking-wide text-muted uppercase">
            <th className="py-1 font-medium">Karat</th>
            <th className="py-1 font-medium">Purity</th>
            <th className="py-1 text-right font-medium">Gold content value</th>
          </tr>
        </thead>
        <tbody>
          {KARATS.map((k) => (
            <tr key={k} className="border-t border-hairline">
              <td className="py-2 font-medium text-ink">{k}K</td>
              <td className="num py-2 text-muted">{((k / 24) * 100).toFixed(1)}%</td>
              <td className="num py-2 text-right font-medium text-ink">
                {pricePure === null ? "n/a" : money((pricePure * k) / 24, currency)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-3 text-xs leading-relaxed text-muted">
        Purity = karat / 24. Shop prices add making charges, VAT and dealer premiums, so they run above these figures.
      </p>
    </section>
  );
}
