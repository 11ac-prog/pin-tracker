import { prisma } from "@/lib/prisma";
import Link from "next/link";
import { formatCurrency, formatDate, gainLabel, gainToneClass } from "@/lib/format";
import { addPurchaseAction, deletePin } from "./actions";
import { DeleteButton } from "@/components/DeleteButton";
import { cardClass, primaryButtonClass, secondaryButtonClass } from "@/components/form";
import { PinStatus, type Pin } from "@/generated/prisma/client";
import { DeleteIcon, EditIcon, SellIcon, TradeIcon } from "@/components/icons";
import { MethodBadge } from "@/components/pins/MethodBadge";
import { AddPurchaseButton } from "@/components/pins/PurchaseForm";
import { CollectionScroll } from "@/components/pins/CollectionScroll";
import { CollectionSearch } from "@/components/pins/CollectionSearch";
import { CollectionSummary } from "@/components/pins/CollectionSummary";
import { NO_SERIES } from "@/lib/collection-filter";
import { seriesWhere, summarizeCollection } from "@/lib/collection-summary";

export const dynamic = "force-dynamic";

const iconButtonClass =
  "flex h-7 w-7 items-center justify-center rounded border border-white/10 bg-white/5 transition hover:border-white/20";

function PinActions({ pin }: { pin: Pin }) {
  return (
    <div className="flex items-center gap-1.5">
      <Link
        href={`/trades/new?givenPinId=${pin.id}`}
        title="Trade"
        aria-label="Trade"
        className={`${iconButtonClass} text-cyan-300 hover:bg-cyan-400/10`}
      >
        <TradeIcon />
      </Link>
      <Link
        href={`/pins/${pin.id}/sell`}
        title="Sell"
        aria-label="Sell"
        className={`${iconButtonClass} text-emerald-300 hover:bg-emerald-400/10`}
      >
        <SellIcon />
      </Link>
      <Link
        href={`/pins/${pin.id}/edit`}
        title="Edit"
        aria-label="Edit"
        className={`${iconButtonClass} text-slate-300 hover:bg-white/10`}
      >
        <EditIcon />
      </Link>
      <form action={deletePin}>
        <input type="hidden" name="id" value={pin.id} />
        <DeleteButton
          confirmText={`Delete "${pin.name}" from your collection?`}
          className={iconButtonClass}
          ariaLabel="Delete"
          label={<DeleteIcon />}
        />
      </form>
    </div>
  );
}

export default async function PinsPage(props: PageProps<"/pins">) {
  const searchParams = await props.searchParams;
  const view = searchParams.view === "list" ? "list" : "cards";
  const q = typeof searchParams.q === "string" ? searchParams.q.trim() : "";

  const seriesFilter = typeof searchParams.series === "string" ? searchParams.series.trim() : "";

  const [pins, totalOwned, seriesGroups, collectionPins] = await Promise.all([
    prisma.pin.findMany({
      where: {
        status: PinStatus.OWNED,
        ...(seriesFilter === NO_SERIES
          ? { OR: [{ series: null }, { series: "" }] }
          : seriesFilter
            ? { series: { equals: seriesFilter, mode: "insensitive" } }
            : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { series: { contains: q, mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.pin.count({ where: { status: PinStatus.OWNED } }),
    prisma.pin.groupBy({
      by: ["series"],
      where: { status: PinStatus.OWNED },
      _count: { _all: true },
      _sum: { quantity: true },
    }),
    // Whole collection (owned and sold, ignoring the search box) for the
    // summary card — only when one collection is picked.
    seriesFilter
      ? prisma.pin.findMany({
          where: seriesWhere(seriesFilter),
          select: {
            status: true,
            quantity: true,
            pricePaid: true,
            currentValue: true,
            soldPrice: true,
            soldFee: true,
            shippingCost: true,
          },
        })
      : Promise.resolve(null),
  ]);

  const collectionSummary = collectionPins
    ? summarizeCollection(
        collectionPins.filter((p) => p.status === PinStatus.OWNED),
        collectionPins.filter((p) => p.status === PinStatus.SOLD),
      )
    : null;

  // "Different" = distinct cards; "total" = every physical pin (sum of quantities).
  const totalOwnedQty = seriesGroups.reduce((sum, g) => sum + (g._sum.quantity ?? 0), 0);
  const shownQty = pins.reduce((sum, p) => sum + p.quantity, 0);

  // One dropdown entry per series (case-insensitive), with both counts.
  const seriesCounts = new Map<string, { name: string; count: number; total: number }>();
  for (const g of seriesGroups) {
    const name = g.series?.trim();
    if (!name) continue;
    const key = name.toLowerCase();
    const entry = seriesCounts.get(key);
    if (entry) {
      entry.count += g._count._all;
      entry.total += g._sum.quantity ?? 0;
    } else seriesCounts.set(key, { name, count: g._count._all, total: g._sum.quantity ?? 0 });
  }
  const seriesOptions = Array.from(seriesCounts.values()).sort((a, b) => a.name.localeCompare(b.name));

  const viewHref = (v: "cards" | "list") => {
    const params = new URLSearchParams({ view: v });
    if (q) params.set("q", q);
    if (seriesFilter) params.set("series", seriesFilter);
    return `/pins?${params.toString()}`;
  };

  return (
    <div className="space-y-6">
      <CollectionScroll url={viewHref(view)} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-100">Collection</h1>
          <p className="text-sm text-slate-500">
            {q || seriesFilter
              ? `${pins.length} of ${totalOwned} different pins match your filters · ${shownQty} total pins`
              : `${pins.length} different pin${pins.length === 1 ? "" : "s"} · ${shownQty} total pin${shownQty === 1 ? "" : "s"}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex rounded-md border border-white/10 bg-white/5 p-0.5 text-xs">
            <Link
              href={viewHref("cards")}
              className={`rounded px-3 py-1 font-bold uppercase tracking-wider ${
                view === "cards"
                  ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-neutral-950"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              Cards
            </Link>
            <Link
              href={viewHref("list")}
              className={`rounded px-3 py-1 font-bold uppercase tracking-wider ${
                view === "list"
                  ? "bg-gradient-to-r from-emerald-400 to-cyan-400 text-neutral-950"
                  : "text-slate-400 hover:text-slate-100"
              }`}
            >
              List
            </Link>
          </div>
          <Link href="/pins/sell" className={secondaryButtonClass}>
            Sell multiple
          </Link>
          <Link href="/pins/new" className={primaryButtonClass}>
            + Add pin
          </Link>
        </div>
      </div>

      <CollectionSearch initialQuery={q} view={view} series={seriesFilter} seriesOptions={seriesOptions} />

      {collectionSummary ? (
        <CollectionSummary
          name={
            seriesFilter === NO_SERIES
              ? "No collection set"
              : (seriesOptions.find((o) => o.name.toLowerCase() === seriesFilter.toLowerCase())?.name ??
                seriesFilter)
          }
          summary={collectionSummary}
        />
      ) : null}

      {pins.length === 0 && (q || seriesFilter) ? (
        <div className={`${cardClass} border-dashed p-10 text-center text-slate-500`}>
          No pins match your filters.
        </div>
      ) : pins.length === 0 ? (
        <div className={`${cardClass} border-dashed p-10 text-center text-slate-500`}>
          No pins yet.{" "}
          <Link href="/pins/new" className="font-semibold text-emerald-300 underline underline-offset-4">
            Add your first pin
          </Link>
          .
        </div>
      ) : view === "cards" ? (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {pins.map((pin) => {
            // Per pin (one unit), not the whole ×N stack.
            const paid = pin.pricePaid;
            const worth = pin.currentValue;
            const gain = worth !== null && paid !== null ? worth - paid : null;
            return (
              <div key={pin.id} className={`${cardClass} flex flex-col overflow-hidden`}>
                <Link href={`/pins/${pin.id}`}>
                  {pin.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pin.imageUrl}
                      alt=""
                      className="aspect-square w-full border-b border-white/10 object-cover"
                    />
                  ) : (
                    <div className="flex aspect-square w-full items-center justify-center border-b border-white/10 bg-black/20 text-5xl">
                      📌
                    </div>
                  )}
                </Link>
                <div className="flex flex-1 flex-col gap-3 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <Link href={`/pins/${pin.id}`} className="group min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-semibold text-slate-100 group-hover:text-emerald-300">
                          {pin.name}
                        </span>
                        {pin.quantity > 1 ? (
                          <span className="shrink-0 rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                            ×{pin.quantity}
                          </span>
                        ) : null}
                      </div>
                      {pin.series ? (
                        <div className="text-xs text-slate-500">{pin.series}</div>
                      ) : null}
                    </Link>
                    <AddPurchaseButton
                      pinId={pin.id}
                      lastPrice={pin.pricePaid}
                      lastMethod={pin.acquisitionMethod}
                      action={addPurchaseAction}
                      compact
                    />
                  </div>

                  <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
                    <dt className="text-slate-500">Acquired</dt>
                    <dd className="text-right text-slate-300">{formatDate(pin.acquisitionDate)}</dd>
                    <dt className="text-slate-500">Method</dt>
                    <dd className="text-right">
                      <MethodBadge method={pin.acquisitionMethod} />
                    </dd>
                    <dt className="text-slate-500">Paid{pin.quantity > 1 ? " each" : ""}</dt>
                    <dd className="text-right text-slate-300">{formatCurrency(paid)}</dd>
                    <dt className="text-slate-500">Worth{pin.quantity > 1 ? " each" : ""}</dt>
                    <dd className="text-right text-slate-300">{formatCurrency(worth)}</dd>
                    <dt className="text-slate-500">Gain / Loss{pin.quantity > 1 ? " each" : ""}</dt>
                    <dd className={`text-right font-bold ${gainToneClass(gain)}`}>
                      {gainLabel(gain)}
                    </dd>
                  </dl>

                  <div className="mt-auto flex items-center justify-end border-t border-white/5 pt-3">
                    <PinActions pin={pin} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className={`${cardClass} overflow-hidden`}>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-white/5 text-sm">
              <thead className="bg-white/[0.03] text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Pin</th>
                  <th className="px-4 py-3">Acquired</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3 text-right">Paid (each)</th>
                  <th className="px-4 py-3 text-right">Worth (each)</th>
                  <th className="px-4 py-3 text-right">Gain / Loss (each)</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {pins.map((pin) => {
                  // Per pin (one unit), not the whole ×N stack.
                  const paid = pin.pricePaid;
                  const worth = pin.currentValue;
                  const gain = worth !== null && paid !== null ? worth - paid : null;
                  return (
                    <tr key={pin.id} className="transition hover:bg-white/[0.03]">
                      <td className="px-4 py-3">
                        <Link href={`/pins/${pin.id}`} className="group flex items-center gap-3">
                          {pin.imageUrl ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={pin.imageUrl}
                              alt=""
                              className="h-10 w-10 rounded-md border border-white/10 object-cover"
                            />
                          ) : (
                            <div className="flex h-10 w-10 items-center justify-center rounded-md border border-white/10 bg-black/20 text-lg">
                              📌
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-semibold text-slate-100 group-hover:text-emerald-300">
                                {pin.name}
                              </span>
                              {pin.quantity > 1 ? (
                                <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-slate-300">
                                  ×{pin.quantity}
                                </span>
                              ) : null}
                            </div>
                            {pin.series ? (
                              <div className="text-xs text-slate-500">{pin.series}</div>
                            ) : null}
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3 text-slate-400">
                        {formatDate(pin.acquisitionDate)}
                      </td>
                      <td className="px-4 py-3">
                        <MethodBadge method={pin.acquisitionMethod} />
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        {formatCurrency(paid)}
                      </td>
                      <td className="px-4 py-3 text-right text-slate-300">
                        {formatCurrency(worth)}
                      </td>
                      <td className={`px-4 py-3 text-right font-bold ${gainToneClass(gain)}`}>
                        {gainLabel(gain)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-end">
                          <PinActions pin={pin} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
