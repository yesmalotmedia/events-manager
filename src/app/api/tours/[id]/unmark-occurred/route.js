import { readCsv, writeCsv } from "@/lib/csv";

// Undoes a mistaken /mark-occurred: reverses the credit transaction it
// added and reverts the tour to "הזמנה אושרה" so it can be marked again
// correctly once the event actually happens.
export async function POST(request, { params }) {
  try {
    const tours = readCsv("tours.csv");
    const idx = tours.findIndex((t) => t.id === params.id);
    if (idx === -1) return Response.json({ error: "לא נמצא" }, { status: 404 });
    if (tours[idx].event_occurred !== "true") {
      return Response.json({ error: "האירוע לא מסומן כהתקיים" }, { status: 400 });
    }

    const transactions = readCsv("transactions.csv");
    writeCsv(
      "transactions.csv",
      transactions.filter((t) => t.tour_id !== params.id)
    );

    tours[idx].event_occurred = "false";
    tours[idx].status = "הזמנה אושרה";
    writeCsv("tours.csv", tours);

    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
