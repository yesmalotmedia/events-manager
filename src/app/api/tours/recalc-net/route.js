import { readCsv, writeCsv } from "@/lib/csv";
import { recalcTourNet } from "@/lib/netCalc";
import { syncAccountingTransaction } from "@/lib/accountingSync";

export const dynamic = "force-dynamic";

// One-off repair: net_payment/commission/expenses_total were only ever
// recomputed as a side effect of adding/editing/deleting an expense, so
// any tour that never got a single expense (no suppliers at all) was
// stuck with whatever it was created with ("0") forever. Recalculates
// every tour from its current total_amount and expenses in one pass, then
// re-syncs any already-sent-to-accounting tour's ledger transaction to
// match (that transaction was a one-time snapshot and never auto-updates).
export async function POST() {
  try {
    const tours = readCsv("tours.csv");
    const expenses = readCsv("expenses.csv");
    const changed = [];
    for (let i = 0; i < tours.length; i++) {
      const before = tours[i].net_payment;
      recalcTourNet(tours, i, expenses);
      if (tours[i].net_payment !== before) {
        changed.push({
          id: tours[i].id,
          client_name: tours[i].client_name,
          before,
          after: tours[i].net_payment,
        });
      }
      syncAccountingTransaction(tours[i]);
    }
    writeCsv("tours.csv", tours);
    return Response.json({ success: true, updated: changed.length, changed });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
