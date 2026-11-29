import { readCsv, writeCsv, getNextId } from "@/lib/csv";

// For tours closed by רוח צפת's own office: they file the formal payment
// request to accounting themselves (the sheet row + PDF + email that
// /api/accounting creates), so none of that happens here. But Miel is
// still owed this money regardless of who requested it from the client —
// so this still adds the credit transaction to his own ledger, just
// without the formal request. See tours/[id]/page.js's "✓ האירוע התקיים".
export async function POST(request, { params }) {
  try {
    const tours = readCsv("tours.csv");
    const idx = tours.findIndex((t) => t.id === params.id);
    if (idx === -1) return Response.json({ error: "לא נמצא" }, { status: 404 });
    const tour = tours[idx];
    if (tour.event_occurred === "true") {
      return Response.json({ error: "האירוע כבר סומן כהתקיים" }, { status: 400 });
    }

    const transactions = readCsv("transactions.csv");
    const netAmount = parseFloat(tour.net_payment || 0);
    if (netAmount > 0) {
      transactions.push({
        id: getNextId(transactions),
        date: tour.date || new Date().toLocaleDateString("he-IL"),
        type: "credit",
        description: `${tour.client_name}${tour.time ? ` — ${tour.date} • ${tour.time}` : ` — ${tour.date}`}`,
        amount: String(netAmount),
        tour_id: params.id,
        created_at: new Date().toISOString(),
      });
      writeCsv("transactions.csv", transactions);
    }

    tours[idx].event_occurred = "true";
    tours[idx].status = "האירוע התקיים";
    writeCsv("tours.csv", tours);

    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
