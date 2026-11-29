import { sendPaymentRequest } from "@/lib/paymentRequestSend";

export const dynamic = "force-dynamic";

// Sends one paying body's slice of the event — see
// src/lib/paymentRequestSend.js for what this actually does, and
// ../send-all/route.js for sending every unsent row on a split tour in one
// action (what the UI's single "שלח לנהח"ש" button uses).
export async function POST(request, { params }) {
  try {
    const result = await sendPaymentRequest(params.id, params.requestId);
    return Response.json({ success: true, ...result });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
