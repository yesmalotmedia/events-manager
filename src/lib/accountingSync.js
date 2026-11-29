import { readCsv, writeCsv } from "./csv";

// A tour's credit transaction is created once, as a snapshot of
// net_payment at the moment it's sent to accounting — later changes
// (adding/removing a supplier, editing the price) update the tour's own
// net_payment but don't automatically propagate to that already-created
// ledger entry. Call this after recalculating a tour's net_payment to
// keep the two in sync whenever the tour has already been sent.
export function syncAccountingTransaction(tour) {
  if (tour.sent_to_accounting !== "true") return;
  const transactions = readCsv("transactions.csv");
  const idx = transactions.findIndex(
    (t) => t.tour_id === tour.id && t.type === "credit",
  );
  if (idx === -1) return;
  transactions[idx].amount = String(parseFloat(tour.net_payment || 0));
  writeCsv("transactions.csv", transactions);
}
