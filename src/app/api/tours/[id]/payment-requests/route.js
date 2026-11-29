import { readCsv, writeCsv, getNextId } from "@/lib/csv";
import { recalcTourFromPayers } from "@/lib/netCalc";

export const dynamic = "force-dynamic";

// One event (tour) can be billed to several paying bodies — e.g. an event
// jointly funded by 3 organizations. The event itself (date/location/
// suppliers/costs/order document) stays a single tour row, managed right
// alongside suppliers/products on the tour detail page; total_amount
// becomes the SUM of these rows the moment any exist (see
// recalcTourFromPayers), driving expenses_total/commission/net_payment
// exactly like before. Only "שליחה לנהח"ש" itself splits — one row here
// per paying body, sent independently via ./[requestId]/send/route.js.
export async function GET(request, { params }) {
  try {
    const requests = readCsv("payment_requests.csv").filter(
      (r) => r.tour_id === params.id,
    );
    return Response.json(requests);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  try {
    const tours = readCsv("tours.csv");
    const tourIdx = tours.findIndex((t) => t.id === params.id);
    if (tourIdx === -1) return Response.json({ error: "אירוע לא נמצא" }, { status: 404 });
    if (tours[tourIdx].sent_to_accounting === "true") {
      return Response.json(
        { error: "האירוע כבר נשלח לנהח\"ש במלואו — אי אפשר לפצל אחרי שליחה" },
        { status: 400 },
      );
    }

    const body = await request.json();
    if (!body.client_name || !body.amount) {
      return Response.json({ error: "חסר שם גוף משלם או סכום" }, { status: 400 });
    }

    const requests = readCsv("payment_requests.csv");
    const newRequest = {
      id: getNextId(requests),
      tour_id: params.id,
      client_name: body.client_name,
      client_id: body.client_id || "",
      contact_name: body.contact_name || "",
      contact_phone: body.contact_phone || "",
      contact_email: body.contact_email || "",
      amount: String(body.amount),
      sent: "false",
      accounting_request_id: "",
      created_at: new Date().toISOString(),
    };
    requests.push(newRequest);
    writeCsv("payment_requests.csv", requests);

    const expenses = readCsv("expenses.csv");
    recalcTourFromPayers(tours, tourIdx, requests, expenses);
    writeCsv("tours.csv", tours);

    return Response.json({ request: newRequest, tour: tours[tourIdx] }, { status: 201 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
