import { sendAllPaymentRequests } from "@/lib/paymentRequestSend";

export const dynamic = "force-dynamic";

// Driven by the single "שלח לנהח"ש" button for a split event — sends every
// unsent paying body one at a time. See src/lib/paymentRequestSend.js.
export async function POST(request, { params }) {
  try {
    const results = await sendAllPaymentRequests(params.id);
    return Response.json({ success: true, results });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
