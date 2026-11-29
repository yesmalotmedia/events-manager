import { readCsv, writeCsv, getNextId } from "@/lib/csv";
import { syncTourToSheet } from "@/lib/sheetsSync";
import { syncTourToCalendar } from "@/lib/calendar";
import { findConflictingTours } from "@/lib/collisions";
import { Resend } from "resend";

export const dynamic = "force-dynamic";

// Public, unauthenticated endpoint (not in middleware's protected matcher) —
// a prospective client fills in their own request at /book, which lands
// here as a new pending tour for Miel to continue pricing internally.
// Self-contained on purpose: /api/tours, /api/clients and /api/send-email
// all require login, so an anonymous visitor's browser can't call them —
// this route does the tour creation, client upsert, and owner notification
// itself instead of exposing those protected routes publicly.
function makeTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

const REQUIRED_FIELDS = [
  "client_name",
  "client_id",
  "contact_name",
  "contact_phone",
  "contact_email",
  "num_participants",
  "event_type",
  "date",
  "time",
  "location",
  "payment_method",
];

export async function POST(request) {
  try {
    const body = await request.json();
    const missing = REQUIRED_FIELDS.filter((f) => !String(body[f] || "").trim());
    if (missing.length > 0) {
      return Response.json({ error: "חסרים פרטים נדרשים" }, { status: 400 });
    }

    const tours = readCsv("tours.csv");
    const newTour = {
      id: getNextId(tours),
      timestamp: makeTimestamp(),
      client_name: body.client_name,
      client_id: body.client_id,
      contact_name: body.contact_name,
      contact_phone: body.contact_phone,
      contact_email: body.contact_email,
      participants_desc: body.participants_desc || "",
      num_participants: body.num_participants,
      event_type: body.event_type,
      notes: body.notes || "",
      date: body.date,
      time: body.time,
      location: body.location,
      payment_method: body.payment_method,
      total_amount: "0",
      content_amount: "0",
      expenses_total: "0",
      commission: "0",
      net_payment: "0",
      balance: "",
      status: "ממתין",
      sent_to_accounting: "false",
      accounting_request_id: "",
      sheets_row: "",
      calendar_event_id: "",
    };

    // A self-booked slot never goes through TourForm's own warning, so this
    // is the one place left to flag it — folded into the notification
    // email below instead of blocking a public visitor's submission.
    const conflicts = findConflictingTours(tours, newTour);

    try {
      newTour.calendar_event_id = (await syncTourToCalendar(newTour)) || "";
    } catch (e) {
      console.error("Calendar sync error:", e.message);
    }

    tours.push(newTour);
    writeCsv("tours.csv", tours);
    syncTourToSheet(newTour).catch((e) =>
      console.error("Sheets sync error:", e.message),
    );

    // Upsert client — same matching logic as /api/clients
    const clients = readCsv("clients.csv");
    const clientPayload = {
      name: body.client_name,
      client_id: body.client_id,
      contact_name: body.contact_name,
      contact_phone: body.contact_phone,
      contact_email: body.contact_email,
      participants_desc: body.participants_desc || "",
      payment_method: body.payment_method,
    };
    const existing = clients.find(
      (c) => c.name?.trim().toLowerCase() === body.client_name.trim().toLowerCase(),
    );
    if (existing) {
      const idx = clients.findIndex((c) => c.id === existing.id);
      clients[idx] = { ...clients[idx], ...clientPayload, id: existing.id };
    } else {
      clients.push({ id: getNextId(clients), ...clientPayload });
    }
    writeCsv("clients.csv", clients);

    // Notify Miel directly — not through /api/send-email, which requires login
    try {
      const resend = new Resend(process.env.RESEND_API_KEY);
      const { error } = await resend.emails.send({
        from: `רוח צפת <${process.env.RESEND_FROM}>`,
        to: "miel1983@gmail.com",
        subject: `פנייה חדשה מ-${body.client_name}`,
        html: `
          <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
            <div style="background:#2C4A7C;padding:20px;border-radius:8px 8px 0 0;">
              <h2 style="color:white;margin:0;font-size:16px;">פנייה חדשה דרך טופס ההזמנה</h2>
            </div>
            <div style="background:#F5F0E8;padding:20px;border:1px solid #E8DFD0;border-top:none;border-radius:0 0 8px 8px;font-size:14px;color:#2A1F14;">
              <p><strong>${body.client_name}</strong> (${body.event_type})</p>
              <p>תאריך: ${body.date} ${body.time} | מיקום: ${body.location}</p>
              <p>איש קשר: ${body.contact_name} | ${body.contact_phone} | ${body.contact_email}</p>
              ${body.notes ? `<p>הערות: ${body.notes}</p>` : ""}
              ${
                conflicts.length > 0
                  ? `<p style="color:#b91c1c;font-weight:bold;">⚠️ שים לב: יש התנגשות אפשרית עם: ${conflicts
                      .map((c) => `${c.client_name || "(ללא שם)"} — ${c.date} ${c.time}`)
                      .join(", ")}</p>`
                  : ""
              }
            </div>
          </div>
        `,
      });
      if (error) console.error("Intake notification email error:", error.message || error);
    } catch (e) {
      console.error("Intake notification email error:", e.message);
    }

    return Response.json({ success: true, id: newTour.id });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
