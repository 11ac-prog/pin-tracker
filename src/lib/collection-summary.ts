import type { Prisma } from "@/generated/prisma/client";
import { NO_SERIES } from "@/lib/collection-filter";
import { lineTotal } from "@/lib/format";

// Prisma filter for "every pin in this collection" (case-insensitive, same
// matching the Collection page already uses). Works for owned AND sold pins.
export function seriesWhere(seriesFilter: string): Prisma.PinWhereInput {
  if (seriesFilter === NO_SERIES) return { OR: [{ series: null }, { series: "" }] };
  return { series: { equals: seriesFilter, mode: "insensitive" } };
}

type OwnedPin = { quantity: number; pricePaid: number | null; currentValue: number | null };
type SoldPin = {
  quantity: number;
  pricePaid: number | null;
  soldPrice: number | null;
  soldFee: number | null;
  shippingCost: number | null;
};

export type CollectionSummary = {
  // Cost of every pin in the collection, owned and sold.
  spent: number;
  spentOwned: number;
  spentSold: number;
  // Sales: cash received after the fee and shipping you paid, and what's left
  // after also taking off what those sold pins cost.
  soldCount: number;
  madeFromSales: number;
  realizedProfit: number;
  // Worth of what you still own (only pins with a worth set count), and the
  // gain/loss measured on those same pins.
  worth: number;
  pricedCount: number;
  ownedCount: number;
  unrealizedGain: number;
};

export function summarizeCollection(owned: OwnedPin[], sold: SoldPin[]): CollectionSummary {
  const spentOwned = owned.reduce((sum, p) => sum + (lineTotal(p.pricePaid, p.quantity) ?? 0), 0);
  const spentSold = sold.reduce((sum, p) => sum + (lineTotal(p.pricePaid, p.quantity) ?? 0), 0);

  const madeFromSales = sold.reduce(
    (sum, p) => sum + ((p.soldPrice ?? 0) - (p.soldFee ?? 0) - (p.shippingCost ?? 0)),
    0,
  );

  const priced = owned.filter((p) => p.currentValue !== null);
  const worth = priced.reduce((sum, p) => sum + (lineTotal(p.currentValue, p.quantity) ?? 0), 0);
  const pricedCost = priced.reduce((sum, p) => sum + (lineTotal(p.pricePaid, p.quantity) ?? 0), 0);

  return {
    spent: spentOwned + spentSold,
    spentOwned,
    spentSold,
    soldCount: sold.length,
    madeFromSales,
    realizedProfit: madeFromSales - spentSold,
    worth,
    pricedCount: priced.length,
    ownedCount: owned.length,
    unrealizedGain: worth - pricedCost,
  };
}
