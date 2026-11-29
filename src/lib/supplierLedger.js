import { readCsv } from "./csv";

// Supplier debt is tracked starting from this date — anything before stays
// the old sheet's responsibility (per Miel's decision 2026-10-17): there is
// no opening balance for suppliers, only events on/after this date count.
const CUTOFF = { d: 1, m: 10, y: 2026 };

function parseDMY(str) {
  const [d, m, y] = (str || "").split("/").map(Number);
  if (!d || !m || !y) return null;
  return { d, m, y };
}

function isOnOrAfterCutoff(dateStr) {
  const dmy = parseDMY(dateStr);
  if (!dmy) return false;
  const value = dmy.y * 10000 + dmy.m * 100 + dmy.d;
  const cutoffValue = CUTOFF.y * 10000 + CUTOFF.m * 100 + CUTOFF.d;
  return value >= cutoffValue;
}

// Adds {owed, paid, balance, lines} to each supplier: owed = sum of
// my_cost across their expenses on tours dated on/after the cutoff AND
// confirmed to have actually happened — that's the real signal, not just
// an approved-but-maybe-cancelled booking. "Confirmed" means either
// sent_to_accounting (the normal self-closed flow) or event_occurred (for
// tours closed by רוח צפת's own office, which report to accounting
// themselves — see tours/[id]/page.js's "✓ האירוע התקיים" action). Either
// one, deliberately set by Miel once he knows for certain, is enough;
// neither is inferred from status/date alone. paid = sum of logged
// payments in supplier_payments.csv; balance = owed - paid; lines = the
// individual tours/expenses owed is made of, for display.
export function getSupplierBalances(suppliers) {
  const tours = readCsv("tours.csv");
  const expenses = readCsv("expenses.csv");
  const payments = readCsv("supplier_payments.csv");

  const toursById = new Map(tours.map((t) => [t.id, t]));
  const eligibleTourIds = new Set(
    tours
      .filter(
        (t) =>
          isOnOrAfterCutoff(t.date) &&
          (t.sent_to_accounting === "true" || t.event_occurred === "true"),
      )
      .map((t) => t.id),
  );

  return suppliers.map((s) => {
    const ownExpenses = expenses.filter(
      (e) => e.supplier_id === s.id && eligibleTourIds.has(e.tour_id),
    );
    const lines = ownExpenses.map((e) => {
      const tour = toursById.get(e.tour_id);
      const amount = parseFloat(e.quantity || 1) * parseFloat(e.my_cost || e.amount || 0);
      return {
        tour_id: e.tour_id,
        client_name: tour?.client_name || "אירוע לא ידוע",
        date: tour?.date || "",
        time: tour?.time || "",
        amount,
      };
    });
    const owed = lines.reduce((sum, l) => sum + l.amount, 0);
    const paid = payments
      .filter((p) => p.supplier_id === s.id)
      .reduce((sum, p) => sum + parseFloat(p.amount || 0), 0);
    return { ...s, owed, paid, balance: owed - paid, lines };
  });
}
