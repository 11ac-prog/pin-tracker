import { cardClass, statLabelClass } from "@/components/form";
import { formatCurrency, gainLabel, gainToneClass } from "@/lib/format";
import type { CollectionSummary as Summary } from "@/lib/collection-summary";

// Shown on the Collection page when a single collection is selected: what that
// collection cost, what its sales brought in, and what the rest is worth.
export function CollectionSummary({ name, summary }: { name: string; summary: Summary }) {
  const s = summary;
  const soldWord = `${s.soldCount} pin${s.soldCount === 1 ? "" : "s"} sold`;

  return (
    <section aria-label={`${name} summary`} className="space-y-2">
      <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">{name}</h2>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className={`${cardClass} p-4`}>
          <div className={statLabelClass}>Spent so far</div>
          <div className="mt-1 text-2xl font-bold text-slate-100">{formatCurrency(s.spent)}</div>
          <ul className="mt-2 space-y-0.5 border-t border-white/5 pt-2 text-xs text-slate-400">
            <li className="flex justify-between">
              <span>On pins you still own</span>
              <span className="text-slate-300">{formatCurrency(s.spentOwned)}</span>
            </li>
            <li className="flex justify-between">
              <span>On pins you sold</span>
              <span className="text-slate-300">{formatCurrency(s.spentSold)}</span>
            </li>
          </ul>
        </div>

        <div className={`${cardClass} p-4`}>
          <div className={statLabelClass}>Made from sales</div>
          <div className="mt-1 text-2xl font-bold text-slate-100">
            {s.soldCount === 0 ? "$0.00" : formatCurrency(s.madeFromSales)}
          </div>
          <div className="text-xs text-slate-500">
            {s.soldCount === 0 ? "Nothing sold from here yet" : `${soldWord}, after fees and shipping`}
          </div>
          {s.soldCount > 0 ? (
            <ul className="mt-2 space-y-0.5 border-t border-white/5 pt-2 text-xs text-slate-400">
              <li className="flex justify-between">
                <span>Profit on those pins</span>
                <span className={`font-semibold ${gainToneClass(s.realizedProfit)}`}>
                  {gainLabel(s.realizedProfit)}
                </span>
              </li>
            </ul>
          ) : null}
        </div>

        <div className={`${cardClass} p-4`}>
          <div className={statLabelClass}>Worth of what you own</div>
          <div className="mt-1 text-2xl font-bold text-slate-100">{formatCurrency(s.worth)}</div>
          <div className="text-xs text-slate-500">
            {s.pricedCount} of {s.ownedCount} pins have a worth set
          </div>
          <ul className="mt-2 space-y-0.5 border-t border-white/5 pt-2 text-xs text-slate-400">
            <li className="flex justify-between">
              <span>Gain / loss vs. cost</span>
              <span className={`font-semibold ${gainToneClass(s.pricedCount ? s.unrealizedGain : null)}`}>
                {gainLabel(s.pricedCount ? s.unrealizedGain : null)}
              </span>
            </li>
          </ul>
        </div>
      </div>
    </section>
  );
}
