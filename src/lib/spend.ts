// "Total paid" is a running total of what you actually spent on pins, not
// something worked out from each pin's price × quantity (those move around
// with sales, gifts and trades, so they can't be trusted as a total).
//
// It starts from a fixed amount — everything spent before the cut-off below,
// as agreed — and from then on only grows: each purchase you log adds exactly
// what you paid for it (method BOUGHT), and shipping paid on a new trade adds
// that shipping. Gifts add $0, trades add only their shipping, and sales never
// change it. Purchases created before the cut-off are already in the baseline,
// so editing an older purchase never moves the total.
export const SPEND_BASELINE = {
  // Anything created after this instant counts on top of the baseline.
  // (The only purchases logged after Nov 25 are the two free gifts, $0.)
  since: new Date("2026-11-26T00:00:00.000Z"),
  // The agreed total before the cut-off, split the way the dashboard shows it.
  pins: 5581.48,
  boards: 12.77,
  shipping: 16.06,
} as const;

export const SPEND_BASELINE_TOTAL = SPEND_BASELINE.pins + SPEND_BASELINE.boards + SPEND_BASELINE.shipping; // 5,610.31
