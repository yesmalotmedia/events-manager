import { readCsv, writeCsv, getNextId } from "@/lib/csv";
import { markCheckboxInSheet } from "@/lib/sheetsSync";
import { appendToSheet, updatePdfLink } from "@/lib/sheets";
import { savePdf } from "@/lib/pdfStorage";
import { renderToBuffer } from "@react-pdf/renderer";
import { TourPdfDocument } from "@/components/ui/TourPdf";
import { getLogoBuffer } from "@/lib/logoData";
import { Resend } from "resend";
import { createElement } from "react";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  try {
    const { tourId } = await request.json();
    if (!tourId) return Response.json({ error: "חסר tourId" }, { status: 400 });

    const tours = readCsv("tours.csv");
    const tour = tours.find((t) => t.id === tourId);
    const allExpenses = readCsv("expenses.csv");
    const tourExpenses = allExpenses.filter((e) => e.tour_id === tourId);
    const suppliers = readCsv("suppliers.csv");
    if (!tour) return Response.json({ error: "אירוע לא נמצא" }, { status: 404 });
    // The client hides the "send" button once sent, but that's not a real
    // guard — a second in-flight request (double-click, two open tabs)
    // would otherwise create a duplicate credit transaction, duplicate
    // sheet row and duplicate email.
    if (tour.sent_to_accounting === "true") {
      return Response.json({ error: "האירוע כבר נשלח לנהח\"ש" }, { status: 400 });
    }

    // Generate PDF
    const logoBuffer = getLogoBuffer();
    const pdfBuffer = await renderToBuffer(
      createElement(TourPdfDocument, {
        tour,
        type: "order",
        logoBuffer,
        expenses: tourExpenses,
        suppliers,
      }),
    );
    const fileName =
      `${tour.client_name}_${tour.date || "ללא_תאריך"}.pdf`.replace(
        /[\/\\:]/g,
        "",
      );

    // Send PDF by email to me only. Own try/catch, matching the pattern
    // below for the sheet operations: an email failure (e.g. unverified
    // domain) shouldn't block the core accounting action. resend.emails.send()
    // returns {data, error} and does NOT throw on API-level failures, so
    // the error must be checked manually or a rejected send looks identical
    // to a successful one.
    try {
      const { error } = await resend.emails.send({
        from: process.env.RESEND_FROM || "onboarding@resend.dev",
        to: ["miel1983@gmail.com", "office@tsfat.org.il", "tsfat@tsfat.org.il"],
        subject: `רוח צפת | ${tour.event_type} — פרטי חיוב`,
        html: `
          <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
            <div style="background:white;padding:24px;border-radius:8px 8px 0 0;border-bottom:2px solid #2C4A7C;">
              <h2 style="color:#2C4A7C;margin:0;">רוח צפת</h2>
            </div>
            <div style="background:#F5F0E8;padding:24px;border:1px solid #E8DFD0;border-top:none;border-radius:0 0 8px 8px;">
              <table style="width:100%;font-size:14px;border-collapse:collapse;">
                <tr><td style="color:#755F4D;padding:6px 0;">שם לקוח</td><td style="font-weight:bold;">${tour.client_name}</td></tr>
                <tr><td style="color:#755F4D;padding:6px 0;">תאריך</td><td>${tour.date || "—"}</td></tr>
                <tr><td style="color:#755F4D;padding:6px 0;">אירוע</td><td>${tour.event_type || "—"}</td></tr>
                <tr><td style="color:#755F4D;padding:6px 0;">נטו למיאל</td><td style="font-weight:bold;color:#2C4A7C;">₪${parseFloat(tour.net_payment || 0).toLocaleString("he-IL")}</td></tr>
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

    // Mark checkbox in main sheet
    let sheetRow = -1;
    try {
      sheetRow = await markCheckboxInSheet(tour);
    } catch (e) {
      console.error("Sheet checkbox error:", e.message);
    }

    // Send to accounting sheet and get requestId
    let reqId = "";
    try {
      const values = [
        tour.client_name || "",
        tour.date || "",
        tour.event_type || "",
        "מיאל",
        tour.contact_phone || "",
        "",
        tour.total_amount || "",
        tour.contact_email || "",
        "",
        "",
      ];
      reqId = await appendToSheet(
        process.env.ACCOUNTING_SPREADSHEET_ID,
        process.env.ACCOUNTING_SHEET_GID,
        values,
      );
      if (reqId) {
        // Self-hosted instead of Google Drive: service accounts have no
        // storage quota of their own (Drive upload fails outright unless
        // the destination is a Shared Drive, which requires a paid Google
        // Workspace plan — not available on a personal Gmail account).
        // Serving the PDF ourselves from the persistent volume sidesteps
        // that entirely.
        savePdf(reqId, pdfBuffer);
        const docUrl = `${process.env.NEXT_PUBLIC_APP_URL}/api/doc/${reqId}`;
        await updatePdfLink(
          process.env.ACCOUNTING_SPREADSHEET_ID,
          process.env.ACCOUNTING_SHEET_GID,
          reqId,
          docUrl,
        );
      }
    } catch (e) {
      console.error("Accounting sheet error:", e.message);
    }

    // Add credit transaction
    const transactions = readCsv("transactions.csv");
    const netAmount = parseFloat(tour.net_payment || 0);
    if (netAmount > 0) {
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

    // Update tour status
    const idx = tours.findIndex((t) => t.id === tourId);
    tours[idx].sent_to_accounting = "true";
    tours[idx].accounting_request_id = reqId;
    tours[idx].status = 'נשלחו פרטים לנהח"ש';
    if (sheetRow > 0) tours[idx].sheets_row = String(sheetRow);
    writeCsv("tours.csv", tours);

    return Response.json({ success: true, requestId: reqId });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
