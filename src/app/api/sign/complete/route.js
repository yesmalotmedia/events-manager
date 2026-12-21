import { readCsv, writeCsv } from "@/lib/csv";
import { getSignToken, markTokenSigned } from "@/lib/signTokens";
import { renderToBuffer } from "@react-pdf/renderer";
import { TourPdfDocument } from "@/components/ui/TourPdf";
import { TourGroupPdfDocument } from "@/components/ui/TourGroupPdf";
import { getLogoBuffer } from "@/lib/logoData";
import { savePdf } from "@/lib/pdfStorage";
import { Resend } from "resend";
import { createElement } from "react";

export const dynamic = "force-dynamic";

export async function POST(request) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  try {
    const { token, signatureDataUrl } = await request.json();
    if (!token || !signatureDataUrl) {
      return Response.json({ error: "חסרים נתונים" }, { status: 400 });
    }

    const tokenRecord = getSignToken(token);
    if (!tokenRecord)
      return Response.json({ error: "קישור לא תקין" }, { status: 404 });
    if (tokenRecord.status === "signed") {
      return Response.json({ error: "ההזמנה כבר נחתמה" }, { status: 400 });
    }

    const tours = readCsv("tours.csv");

    // A group token (several tours approved by one signature) is handled
    // entirely separately here — it builds one combined PDF, updates every
    // linked tour's status, and returns. The single-tour path below is
    // untouched and keeps running exactly as before for every other token.
    if (tokenRecord.tour_ids) {
      const tourIds = JSON.parse(tokenRecord.tour_ids);
      const groupTours = tourIds.map((id) => tours.find((t) => t.id === id)).filter(Boolean);
      if (groupTours.length === 0) {
        return Response.json({ error: "אירועים לא נמצאו" }, { status: 404 });
      }

      const base64Data = signatureDataUrl.replace(/^data:image\/\w+;base64,/, "");
      const signatureBuffer = Buffer.from(base64Data, "base64");
      const logoBuffer = getLogoBuffer();
      const buffer = await renderToBuffer(
        createElement(TourGroupPdfDocument, { tours: groupTours, signatureBuffer, logoBuffer }),
      );
      const fileName = `${groupTours[0].client_name}_מרוכז_חתום.pdf`.replace(/[\/\\:]/g, "");
      const docId = `S${tokenRecord.id}`;
      savePdf(docId, buffer);

      const recipients = ["miel1983@gmail.com"];
      if (groupTours[0].contact_email) recipients.push(groupTours[0].contact_email);
      const subject = `רוח צפת | הזמנה מרוכזת — ${groupTours.length} אירועים — נחתמה`;
      for (const to of recipients) {
        try {
          const { error } = await resend.emails.send({
            from: process.env.RESEND_FROM || "onboarding@resend.dev",
            to,
            subject,
            html: `
            <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
              <div style="background:#2C4A7C;padding:24px;border-radius:8px;">
                <h2 style="color:white;margin:0;font-size:18px;">${subject}</h2>
              </div>
            </div>`,
            attachments: [{ filename: fileName, content: buffer }],
          });
          if (error) console.error("Sign-complete email error:", error.message || error);
        } catch (e) {
          console.error("Sign-complete email error:", e.message);
        }
      }

      markTokenSigned(token);
      const idSet = new Set(tourIds);
      const updatedTours = tours.map((t) =>
        idSet.has(t.id) ? { ...t, status: "הזמנה אושרה" } : t,
      );
      writeCsv("tours.csv", updatedTours);

      return Response.json({ success: true });
    }

    const tour = tours.find((t) => t.id === tokenRecord.tour_id);
    if (!tour) return Response.json({ error: "אירוע לא נמצא" }, { status: 404 });
    const allExpenses = readCsv("expenses.csv");
    const tourExpenses = allExpenses.filter((e) => e.tour_id === tour.id);
    const suppliers = readCsv("suppliers.csv");

    // A sign link addressed to one specific paying body (split event) must
    // produce a signed PDF and go to the email of THAT body, showing ONLY
    // its own slice — not the tour's own default contact/amount, and not
    // an itemized breakdown of the whole event's cost (that's other
    // paying bodies' business, not this one's).
    let tourForPdf = tour;
    let pdfExpenses = tourExpenses;
    if (tokenRecord.payment_request_id) {
      const paymentRequests = readCsv("payment_requests.csv");
      const pr = paymentRequests.find(
        (r) => r.id === tokenRecord.payment_request_id && r.tour_id === tour.id,
      );
      if (pr) {
        tourForPdf = {
          ...tour,
          client_name: pr.client_name || tour.client_name,
          client_id: pr.client_id || tour.client_id,
          contact_name: pr.contact_name || tour.contact_name,
          contact_phone: pr.contact_phone || tour.contact_phone,
          contact_email: pr.contact_email || tour.contact_email,
          total_amount: pr.amount,
        };
        pdfExpenses = [];
      }
    }

    const base64Data = signatureDataUrl.replace(/^data:image\/\w+;base64,/, "");
    const signatureBuffer = Buffer.from(base64Data, "base64");

    const logoBuffer = getLogoBuffer();
    const buffer = await renderToBuffer(
      createElement(TourPdfDocument, {
        tour: tourForPdf,
        type: "order",
        signatureBuffer,
        logoBuffer,
        expenses: pdfExpenses,
        suppliers,
      }),
    );

    const fileName =
      `${tourForPdf.client_name}_${tour.date || "ללא_תאריך"}_חתום.pdf`.replace(
        /[\/\\:]/g,
        "",
      );

    // Persist the signed PDF under its own sign-token id so it has a
    // permanent link (same storage/serving convention as accounting PDFs —
    // see src/lib/pdfStorage.js and src/app/api/doc/[reqId]) instead of
    // only ever existing as an email attachment that's hard to find again.
    const docId = `S${tokenRecord.id}`;
    savePdf(docId, buffer);

    // Send to client + me. These are notification emails about a signing
    // that already succeeded (recorded below) — a failed send shouldn't
    // block recording the signature, so each is logged rather than thrown.
    // resend.emails.send() returns {data, error} and does NOT throw on
    // API-level failures (e.g. unverified domain), so the error must be
    // checked manually or a rejected send looks identical to success.
    const recipients = ["miel1983@gmail.com"];
    if (tourForPdf.contact_email) recipients.push(tourForPdf.contact_email);

    for (const to of recipients) {
      try {
        const { error } = await resend.emails.send({
          from: process.env.RESEND_FROM || "onboarding@resend.dev",
          to,
          subject: `רוח צפת | ${tour.event_type} — הזמנה חתומה`,
          html: (() => {
            const isHiba = ["הופעה להקת היבא", "הופעה להקת היבא דואו"].includes(
              tour.event_type,
            );
            const accent = isHiba ? "#C4552A" : "#2C4A7C";
            const title = `רוח צפת | ${tour.event_type} — הזמנה חתומה`;
            return `
            <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
              <div style="background:${accent};padding:24px;border-radius:8px;">
                <h2 style="color:white;margin:0;font-size:18px;">${title}</h2>
              </div>
            </div>`;
          })(),
          attachments: [{ filename: fileName, content: buffer }],
        });
        if (error) console.error("Sign-complete email error:", error.message || error);
      } catch (e) {
        console.error("Sign-complete email error:", e.message);
      }
    }

    // If already sent to accounting — send signed PDF to me with note
    if (tour.accounting_request_id) {
      try {
        const { error } = await resend.emails.send({
          from: process.env.RESEND_FROM || "onboarding@resend.dev",
          to: "miel1983@gmail.com",
          subject: `רוח צפת | ${tour.event_type} — הזמנה חתומה [${tour.accounting_request_id}]`,
          html: `
            <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
              <div style="background:#B8860B;padding:16px 24px;border-radius:8px 8px 0 0;">
                <h3 style="color:white;margin:0;">עדכון: הזמנה נחתמה</h3>
              </div>
              <div style="background:#F5F0E8;padding:24px;border:1px solid #E8DFD0;border-top:none;border-radius:0 0 8px 8px;">
                <p style="color:#2A1F14;">הלקוח <strong>${tour.client_name}</strong> חתם על ההזמנה.</p>
                <p style="color:#755F4D;">מזהה דרישה בנהח"ש: <strong>${tour.accounting_request_id}</strong></p>
                <p style="color:#755F4D;font-size:13px;">מצורף ה-PDF החתום לעדכון ידני בטבלה.</p>
              </div>
            </div>
          `,
          attachments: [{ filename: fileName, content: buffer }],
        });
        if (error) console.error("Sign-complete email error:", error.message || error);
      } catch (e) {
        console.error("Sign-complete email error:", e.message);
      }
    }

    markTokenSigned(token);

    const idx = tours.findIndex((t) => t.id === tokenRecord.tour_id);
    if (idx !== -1) {
      tours[idx].status = "הזמנה אושרה";
      writeCsv("tours.csv", tours);
    }

    return Response.json({ success: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
