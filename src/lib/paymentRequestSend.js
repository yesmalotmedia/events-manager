import { readCsv, writeCsv, getNextId } from "@/lib/csv";
import { markCheckboxInSheet } from "@/lib/sheetsSync";
import { appendToSheet, updatePdfLink } from "@/lib/sheets";
import { savePdf } from "@/lib/pdfStorage";
import { renderToBuffer } from "@react-pdf/renderer";
import { TourPdfDocument } from "@/components/ui/TourPdf";
import { getLogoBuffer } from "@/lib/logoData";
import { Resend } from "resend";
import { createElement } from "react";

// Sends ONE paying body's slice of an event to נהח"ש — its own sheet row,
// its own PDF (addressed to it, for its own amount), its own credit to
// Miel's ledger (his share of net_payment proportional to this slice of
// total_amount). Used both for a lone unsplit tour (one call) and for a
// split tour (looped sequentially — never in parallel: @react-pdf/renderer's
// yoga-layout WASM layer isn't safe for concurrent renderToBuffer calls in
// the same process, confirmed by a real BindingError when two sends
// overlapped in testing). See sendAllPaymentRequests below for the loop and
// src/app/tours/[id]/page.js for the single "שלח לנהח"ש" button driving both.
export async function sendPaymentRequest(tourId, requestId) {
  const resend = new Resend(process.env.RESEND_API_KEY);

  const tours = readCsv("tours.csv");
  const tourIdx = tours.findIndex((t) => t.id === tourId);
  if (tourIdx === -1) throw new Error("אירוע לא נמצא");
  const tour = tours[tourIdx];

  const requests = readCsv("payment_requests.csv");
  const reqIdx = requests.findIndex((r) => r.id === requestId && r.tour_id === tourId);
  if (reqIdx === -1) throw new Error("דרישת תשלום לא נמצאה");
  const pr = requests[reqIdx];
  if (pr.sent === "true") throw new Error("דרישת התשלום הזו כבר נשלחה");

  const allExpenses = readCsv("expenses.csv");
  const tourExpenses = allExpenses.filter((e) => e.tour_id === tourId);
  const suppliers = readCsv("suppliers.csv");

  const tourForPdf = {
    ...tour,
    client_name: pr.client_name,
    client_id: pr.client_id,
    contact_name: pr.contact_name,
    contact_phone: pr.contact_phone,
    contact_email: pr.contact_email,
    total_amount: pr.amount,
  };

  const logoBuffer = getLogoBuffer();
  const pdfBuffer = await renderToBuffer(
    createElement(TourPdfDocument, {
      tour: tourForPdf,
      type: "order",
      logoBuffer,
      expenses: tourExpenses,
      suppliers,
    }),
  );
  const fileName = `${pr.client_name}_${tour.date || "ללא_תאריך"}.pdf`.replace(/[\/\\:]/g, "");

  try {
    const { error } = await resend.emails.send({
      from: process.env.RESEND_FROM || "onboarding@resend.dev",
      to: ["miel1983@gmail.com", "office@tsfat.org.il", "tsfat@tsfat.org.il"],
      subject: `רוח צפת | ${tour.event_type} — פרטי חיוב (${pr.client_name})`,
      html: `
        <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
          <div style="background:white;padding:24px;border-radius:8px 8px 0 0;border-bottom:2px solid #2C4A7C;">
            <h2 style="color:#2C4A7C;margin:0;">רוח צפת</h2>
          </div>
          <div style="background:#F5F0E8;padding:24px;border:1px solid #E8DFD0;border-top:none;border-radius:0 0 8px 8px;">
            <table style="width:100%;font-size:14px;border-collapse:collapse;">
              <tr><td style="color:#755F4D;padding:6px 0;">גוף משלם</td><td style="font-weight:bold;">${pr.client_name}</td></tr>
              <tr><td style="color:#755F4D;padding:6px 0;">תאריך</td><td>${tour.date || "—"}</td></tr>
              <tr><td style="color:#755F4D;padding:6px 0;">אירוע</td><td>${tour.event_type || "—"}</td></tr>
              <tr><td style="color:#755F4D;padding:6px 0;">סכום החלק הזה</td><td style="font-weight:bold;color:#2C4A7C;">₪${parseFloat(pr.amount || 0).toLocaleString("he-IL")}</td></tr>
            </table>
          </div>
        </div>
      `,
      attachments: [{ filename: fileName, content: pdfBuffer }],
    });
    if (error) console.error("Accounting email error:", error.message || error);
  } catch (e) {
    console.error("Accounting email error:", e.message);
  }

  let reqId = "";
  try {
    const values = [
      pr.client_name || "",
      tour.date || "",
      tour.event_type || "",
      "מיאל",
      pr.contact_phone || "",
      "",
      pr.amount || "",
      pr.contact_email || "",
      "",
      "",
    ];
    reqId = await appendToSheet(
      process.env.ACCOUNTING_SPREADSHEET_ID,
      process.env.ACCOUNTING_SHEET_GID,
      values,
    );
    if (reqId) {
      savePdf(reqId, pdfBuffer);
      const docUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/doc/${reqId}`;
      await updatePdfLink(process.env.ACCOUNTING_SPREADSHEET_ID, process.env.ACCOUNTING_SHEET_GID, reqId, docUrl);
    }
  } catch (e) {
    console.error("Accounting sheet error:", e.message);
  }

  requests[reqIdx] = { ...pr, sent: "true", accounting_request_id: reqId };
  writeCsv("payment_requests.csv", requests);

  const remaining = readCsv("payment_requests.csv").filter(
    (r) => r.tour_id === tourId && r.sent !== "true",
  );
  let tourFullySent = false;
  if (remaining.length === 0) {
    let sheetRow = -1;
    try {
      sheetRow = await markCheckboxInSheet(tour);
    } catch (e) {
      console.error("Sheet checkbox error:", e.message);
    }
    const freshTours = readCsv("tours.csv");
    const freshIdx = freshTours.findIndex((t) => t.id === tourId);
    freshTours[freshIdx].sent_to_accounting = "true";
    freshTours[freshIdx].accounting_request_id = reqId;
    freshTours[freshIdx].status = 'נשלחו פרטים לנהח"ש';
    if (sheetRow > 0) freshTours[freshIdx].sheets_row = String(sheetRow);
    writeCsv("tours.csv", freshTours);

    // One credit row per EVENT, not per paying body — even a split tour
    // is one net income to Miel's ledger. Created here, once, when every
    // payer has been sent (not inside the per-payer loop above), using
    // the tour's own combined net_payment — same shape as the plain
    // single-client accounting route uses for an unsplit tour.
    const netAmount = parseFloat(freshTours[freshIdx].net_payment) || 0;
    if (netAmount > 0) {
      const transactions = readCsv("transactions.csv");
      transactions.push({
        id: getNextId(transactions),
        date: tour.date || new Date().toLocaleDateString("he-IL"),
        type: "credit",
        description: `${tour.client_name}${tour.time ? ` — ${tour.date} • ${tour.time}` : ` — ${tour.date}`}`,
        amount: String(netAmount),
        tour_id: tourId,
        created_at: new Date().toISOString(),
      });
      writeCsv("transactions.csv", transactions);
    }
    tourFullySent = true;
  }

  return { requestId: reqId, tourFullySent };
}

// Sends every not-yet-sent payment request for a tour, one at a time (see
// the concurrency note above) — what the single "שלח לנהח"ש" button does
// for a split event.
export async function sendAllPaymentRequests(tourId) {
  const results = [];
  let rows = readCsv("payment_requests.csv").filter(
    (r) => r.tour_id === tourId && r.sent !== "true",
  );
  for (const row of rows) {
    const result = await sendPaymentRequest(tourId, row.id);
    results.push({ requestId: row.id, ...result });
  }
  return results;
}
