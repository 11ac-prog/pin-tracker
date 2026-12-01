import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/generated/prisma/client";

// Pin.pricePaid is the cost per unit of the pins you currently OWN of this
// card. It only changes when you add, edit or remove a purchase, and then only
// by that purchase's own amount, blended with what the units you still own
// cost (quantity × pricePaid). It is never re-averaged over units that were
// sold earlier: a sold row keeps the price it had when it was sold, and a
// free/gifted purchase ($0) simply spreads the same owned cost over more
// units. Example: own 2 at $9.87 ($19.73), add 1 free -> $19.73 / 3 = $6.58.

type PinCost = { quantity: number; pricePaid: number | null };

// New price per owned unit after adding `addQty` units at `addPrice`.
function priceAfterAdd(pin: PinCost, addQty: number, addPrice: number | null): number | null {
  if (pin.quantity <= 0) return addPrice; // nothing owned yet: just this purchase
  if (pin.pricePaid === null) return addPrice; // unknown cost stays out of the maths
  if (addPrice === null) return pin.pricePaid; // price not given: don't invent a cost
  return (pin.quantity * pin.pricePaid + addQty * addPrice) / (pin.quantity + addQty);
}

// New price per owned unit after the owned cost moves by `costDelta` and the
// owned quantity moves by `qtyDelta` (used for edits and removals).
function priceAfterChange(pin: PinCost, qtyDelta: number, costDelta: number): number | null {
  const newQty = pin.quantity + qtyDelta;
  if (newQty <= 0) return pin.pricePaid; // nothing left owned: leave the price as it was
  const ownedCost = pin.quantity * (pin.pricePaid ?? 0);
  return Math.max(0, (ownedCost + costDelta) / newQty);
}

export async function addPurchase(
  pinId: string,
  purchase: {
    quantity: number;
    pricePaid: number | null;
    acquisitionDate: Date | null;
    acquisitionMethod: Prisma.PurchaseCreateInput["acquisitionMethod"];
    notes: string | null;
    // Links this purchase to the trade item that created it, so deleting
    // that trade can find and undo exactly this purchase.
    tradeItemId?: string;
  },
) {
  await prisma.$transaction(async (tx) => {
    const pin = await tx.pin.findUniqueOrThrow({
      where: { id: pinId },
      select: { quantity: true, pricePaid: true },
    });
    await tx.purchase.create({ data: { pinId, ...purchase } });
    await tx.pin.update({
      where: { id: pinId },
      data: {
        quantity: { increment: purchase.quantity },
        pricePaid: priceAfterAdd(pin, purchase.quantity, purchase.pricePaid),
      },
    });
  });
}

// Records a purchase for units that are already counted in Pin.quantity —
// used to backfill purchase history for pins that predate the Purchase
// model, where the existing quantity/price is real but was never logged as
// its own row. Unlike addPurchase, this never touches Pin.quantity or the
// price: the units and their cost are already on the pin.
export async function backfillPurchase(
  pinId: string,
  purchase: {
    quantity: number;
    pricePaid: number | null;
    acquisitionDate: Date | null;
    acquisitionMethod: Prisma.PurchaseCreateInput["acquisitionMethod"];
  },
) {
  await prisma.purchase.create({ data: { pinId, ...purchase, notes: null } });
}

export async function updatePurchase(
  purchaseId: string,
  purchase: {
    quantity: number;
    pricePaid: number | null;
    acquisitionDate: Date | null;
    acquisitionMethod: Prisma.PurchaseCreateInput["acquisitionMethod"];
    notes: string | null;
  },
) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.purchase.findUniqueOrThrow({ where: { id: purchaseId } });
    const pin = await tx.pin.findUniqueOrThrow({
      where: { id: existing.pinId },
      select: { quantity: true, pricePaid: true },
    });
    await tx.purchase.update({ where: { id: purchaseId }, data: purchase });

    const qtyDelta = purchase.quantity - existing.quantity;
    const priced = existing.pricePaid !== null || purchase.pricePaid !== null;
    const costDelta =
      purchase.quantity * (purchase.pricePaid ?? 0) - existing.quantity * (existing.pricePaid ?? 0);
    await tx.pin.update({
      where: { id: existing.pinId },
      data: {
        quantity: { increment: qtyDelta },
        pricePaid: priced ? priceAfterChange(pin, qtyDelta, costDelta) : pin.pricePaid,
      },
    });
  });
}

export async function deletePurchase(purchaseId: string) {
  await prisma.$transaction(async (tx) => {
    const existing = await tx.purchase.delete({ where: { id: purchaseId } });
    const pin = await tx.pin.findUniqueOrThrow({
      where: { id: existing.pinId },
      select: { quantity: true, pricePaid: true },
    });
    const costDelta = -(existing.quantity * (existing.pricePaid ?? 0));
    await tx.pin.update({
      where: { id: existing.pinId },
      data: {
        quantity: { decrement: existing.quantity },
        pricePaid:
          existing.pricePaid !== null ? priceAfterChange(pin, -existing.quantity, costDelta) : pin.pricePaid,
      },
    });
  });
}
