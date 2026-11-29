import { readCsv } from "@/lib/csv";
import { renderToBuffer } from "@react-pdf/renderer";
import { TourPdfDocument } from "@/components/ui/TourPdf";
import { getLogoBuffer } from "@/lib/logoData";
import { Resend } from "resend";
import { createElement } from "react";

export const dynamic = "force-dynamic";

const HIBA_EVENTS = ["הופעה להקת היבא", "הופעה להקת היבא דואו"];

function getEmailTheme(eventType) {
  if (HIBA_EVENTS.includes(eventType)) {
    return { accent: "#C4552A", bg: "#F3EDE4", border: "#C9C1B3" };
  }
  return { accent: "#2C4A7C", bg: "#F5F0E8", border: "#E8DFD0" };
}

export async function POST(request) {
  // Back to Resend (HTTPS API), not Gmail SMTP: confirmed via Railway's
  // own deploy logs that outbound SMTP (both port 465 and 587) times out
  // at the TCP connection stage from this host — ETIMEDOUT / command:
  // 'CONN', reproduced consistently, not a one-off. HTTPS (443) doesn't
  // have that problem. The original blocker for Resend (its shared
  // onboarding@resend.dev sender only delivers to the account owner) is
  // now resolved — RESEND_FROM points at a verified custom domain.
  const resend = new Resend(process.env.RESEND_API_KEY);
  try {
    const body = await request.json();
    const {
      tourId,
      type,
      toClient,
      toMe,
      subject,
      message,
      skipPdf,
      isSignEmail,
      ctaUrl,
      ctaLabel,
      paymentRequestId,
    } = body;

    if (!tourId) return Response.json({ error: "חסר tourId" }, { status: 400 });

    const tours = readCsv("tours.csv");
    const tour = tours.find((t) => t.id === tourId);
    const allExpenses = readCsv("expenses.csv");
    const tourExpenses = allExpenses.filter((e) => e.tour_id === tourId);
    const suppliers = readCsv("suppliers.csv");
    if (!tour) return Response.json({ error: "אירוע לא נמצא" }, { status: 404 });

    // When this email is about one specific paying body's slice of a split
    // event, the attached PDF must reflect that body's own amount/contact
    // only — not the tour's default total/contact, and not an itemized
    // breakdown of the whole event's cost (that's other paying bodies'
    // business, not this one's).
    let tourForPdf = tour;
    let pdfExpenses = tourExpenses;
    if (paymentRequestId) {
      const paymentRequests = readCsv("payment_requests.csv");
      const pr = paymentRequests.find(
        (r) => r.id === String(paymentRequestId) && r.tour_id === tourId,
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

    const theme = getEmailTheme(tour.event_type);
    const fileName =
      `${tourForPdf.client_name}_${tour.date || "ללא_תאריך"}.pdf`.replace(
        /[\/\\:]/g,
        "",
      );

    // Build HTML body
    const titleLine = subject || `רוח צפת | ${tour.event_type} — הזמנה`;

    // For sign email — special body with instructions
    const signSubtitle = isSignEmail
      ? `לאישור ההזמנה וחתימה דיגיטלית לחץ/י על הקישור המצורף בהודעה.<br>לאחר החתימה יישלח אליך עותק חתום במייל.`
      : null;

    const htmlBody = `
      <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
        <div style="background:${theme.accent};padding:24px;border-radius:8px 8px 0 0;">
          <h2 style="color:white;margin:0;font-size:18px;">${titleLine}</h2>
          ${signSubtitle ? `<p style="color:rgba(255,255,255,0.85);margin:8px 0 0;font-size:13px;line-height:1.6;">${signSubtitle}</p>` : ""}
        </div>
        <div style="background:${theme.bg};padding:24px;border:1px solid ${theme.border};border-top:none;border-radius:0 0 8px 8px;">
          <p style="color:#2A1F14;white-space:pre-line;margin:0;">${message || ""}</p>
          ${
            ctaUrl
              ? `<div style="text-align:center;margin-top:20px;">
                  <a href="${ctaUrl}" style="background:${theme.accent};color:#ffffff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;font-size:14px;">${ctaLabel || "לחיצה כאן"}</a>
                </div>`
              : ""
          }
        </div>
      </div>
    `;

    const recipients = [];
    if (toClient && toClient.trim()) recipients.push(toClient.trim());
    if (toMe && toMe.trim()) recipients.push(toMe.trim());

    if (recipients.length === 0) {
      return Response.json({ error: "לא הוזנו כתובות מייל" }, { status: 400 });
    }

    // Generate PDF only if needed
    let buffer = null;
    if (!skipPdf) {
      const logoBuffer = getLogoBuffer();
      buffer = await renderToBuffer(
        createElement(TourPdfDocument, {
          tour: tourForPdf,
          type,
          logoBuffer,
          expenses: pdfExpenses,
          suppliers,
        }),
      );
    }

    for (const to of recipients) {
      const emailData = {
        from: `רוח צפת <${process.env.RESEND_FROM}>`,
        to,
        subject: titleLine,
        html: htmlBody,
      };
      if (buffer) {
        emailData.attachments = [{ filename: fileName, content: buffer }];
      }
      // resend.emails.send() returns {data, error} and does NOT throw on
      // API-level failures (e.g. unverified domain) — must check manually
      // or a rejected send silently reports success.
      const { error } = await resend.emails.send(emailData);
      if (error) throw new Error(error.message || JSON.stringify(error));
    }

    return Response.json({ success: true, sent: recipients.length });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
