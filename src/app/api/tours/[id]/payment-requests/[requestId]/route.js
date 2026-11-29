import { readCsv, writeCsv } from "@/lib/csv";
import { recalcTourFromPayers } from "@/lib/netCalc";

export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  try {
    const requests = readCsv("payment_requests.csv");
    const idx = requests.findIndex(
      (r) => r.id === params.requestId && r.tour_id === params.id,
    );
    if (idx === -1) return Response.json({ error: "לא נמצא" }, { status: 404 });
    const body = await request.json();
    // Once sent, the amount is locked — it already drove a real credit
    // transaction and an accounting-sheet row, so changing it now would
    // silently desync those from the tour. Contact details carry no such
    // side effect, so they can still be corrected (e.g. a typo caught
    // after sending) even on a sent request.
    if (requests[idx].sent === "true" && body.amount !== undefined) {
      return Response.json(
        { error: "דרישת התשלום כבר נשלחה — אי אפשר לשנות את הסכום" },
        { status: 400 },
      );
    }
    requests[idx] = {
      ...requests[idx],
      client_name: body.client_name ?? requests[idx].client_name,
      client_id: body.client_id ?? requests[idx].client_id,
      contact_name: body.contact_name ?? requests[idx].contact_name,
      contact_phone: body.contact_phone ?? requests[idx].contact_phone,
      contact_email: body.contact_email ?? requests[idx].contact_email,
      amount: body.amount !== undefined ? String(body.amount) : requests[idx].amount,
    };
    writeCsv("payment_requests.csv", requests);

    const tours = readCsv("tours.csv");
    const tourIdx = tours.findIndex((t) => t.id === params.id);
    if (tourIdx !== -1) {
      const expenses = readCsv("expenses.csv");
      recalcTourFromPayers(tours, tourIdx, requests, expenses);
      writeCsv("tours.csv", tours);
    }

    return Response.json(requests[idx]);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const requests = readCsv("payment_requests.csv");
    const target = requests.find(
      (r) => r.id === params.requestId && r.tour_id === params.id,
    );
    if (!target) return Response.json({ error: "לא נמצא" }, { status: 404 });
    if (target.sent === "true") {
      return Response.json({ error: "דרישת התשלום כבר נשלחה" }, { status: 400 });
    }
    const remaining = requests.filter((r) => r.id !== params.requestId);
    writeCsv("payment_requests.csv", remaining);

    const tours = readCsv("tours.csv");
    const tourIdx = tours.findIndex((t) => t.id === params.id);
    if (tourIdx !== -1) {
      const expenses = readCsv("expenses.csv");
      recalcTourFromPayers(tours, tourIdx, remaining, expenses);
      writeCsv("tours.csv", tours);
    }

    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
