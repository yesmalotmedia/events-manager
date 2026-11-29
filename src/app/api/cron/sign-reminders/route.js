import { readCsv } from "@/lib/csv";
import { getStaleUnsignedTokens, markReminderSent } from "@/lib/signTokens";
import { Resend } from "resend";

// A tour can end up with more than one pending sign token (e.g. "שלח
// הזמנה" clicked more than once over time) — group stale tokens by tour so
// at most one reminder goes out per tour per run, not one per stale token.
function groupStaleTokensByTour(staleTokens) {
  const byTour = new Map();
  for (const t of staleTokens) {
    const existing = byTour.get(t.tour_id);
    if (!existing || new Date(t.created_at) > new Date(existing.created_at)) {
      byTour.set(t.tour_id, t);
    }
  }
  return byTour;
}

// "DD/MM/YYYY" -> true if that date is today or still in the future —
// no point reminding someone to sign for an event that already happened.
function isTodayOrFuture(dateStr) {
  const [d, m, y] = (dateStr || "").split("/").map(Number);
  if (!d || !m || !y) return false;
  const eventDate = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return eventDate >= today;
}

export const dynamic = "force-dynamic";

const REMINDER_DAYS = 3;

// Called daily by a scheduled job (not a user), so it's checked against a
// shared secret instead of a login session — there's no browser session
// for a server-to-server cron call to present.
function isAuthorized(request) {
  const { searchParams } = new URL(request.url);
  const provided = searchParams.get("secret") || request.headers.get("x-cron-secret");
  return !!process.env.CRON_SECRET && provided === process.env.CRON_SECRET;
}

export async function POST(request) {
  if (!isAuthorized(request)) {
    return Response.json({ error: "לא מאומת" }, { status: 401 });
  }

  try {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const stale = getStaleUnsignedTokens(REMINDER_DAYS);
    const allTokens = readCsv("sign_tokens.csv");
    const tours = readCsv("tours.csv");
    const sent = [];

    const staleByTour = groupStaleTokensByTour(stale);

    for (const [tourId, tokenRow] of staleByTour) {
      // Every stale token for this tour gets marked reminded regardless
      // of outcome below, so none of them resurface in tomorrow's run.
      const siblingStaleTokens = stale.filter((t) => t.tour_id === tourId);
      const markAllSiblings = () => siblingStaleTokens.forEach((t) => markReminderSent(t.token));

      const tour = tours.find((t) => t.id === tourId);
      if (!tour) {
        markAllSiblings();
        continue;
      }
      // If the client already signed through any token for this tour
      // (possible when a new link was sent after an earlier one was
      // signed), there's nothing to remind them about.
      const alreadySigned = allTokens.some(
        (t) => t.tour_id === tourId && t.status === "signed",
      );
      if (alreadySigned) {
        markAllSiblings();
        continue;
      }
      // The event itself already happened — reminding them to sign now
      // doesn't make sense.
      if (!isTodayOrFuture(tour.date)) {
        markAllSiblings();
        continue;
      }

      const signUrl = `${process.env.NEXT_PUBLIC_APP_URL}/sign/${tokenRow.token}`;

      if (tour.contact_email) {
        const { error } = await resend.emails.send({
          from: `רוח צפת <${process.env.RESEND_FROM}>`,
          to: tour.contact_email,
          subject: "רוח צפת | תזכורת — ההזמנה שלך מחכה לאישור",
          html: `
            <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
              <div style="background:#2C4A7C;padding:24px;border-radius:8px 8px 0 0;">
                <h2 style="color:white;margin:0;font-size:18px;">תזכורת — ההזמנה שלך מחכה לאישור</h2>
              </div>
              <div style="background:#F5F0E8;padding:24px;border:1px solid #E8DFD0;border-top:none;border-radius:0 0 8px 8px;">
                <p style="color:#2A1F14;">שלום,</p>
                <p style="color:#2A1F14;">שמנו לב שההזמנה עדיין מחכה לאישור וחתימה דיגיטלית מצידך.</p>
                <div style="text-align:center;margin:20px 0;">
                  <a href="${signUrl}" style="background:#2C4A7C;color:#ffffff;padding:14px 32px;border-radius:8px;text-decoration:none;font-weight:bold;display:inline-block;font-size:14px;">לחתימה על ההזמנה</a>
                </div>
                <p style="color:#2A1F14;">אם יש שאלה או שצריך לשנות משהו בפרטים — נשמח לעמוד לרשותך.</p>
                <p style="color:#2A1F14;">בברכה,<br/>רוח צפת</p>
              </div>
            </div>
          `,
        });
        if (error) console.error("Sign reminder email error:", error.message || error);
      }

      try {
        const { error } = await resend.emails.send({
          from: `רוח צפת <${process.env.RESEND_FROM}>`,
          to: "miel1983@gmail.com",
          subject: `תזכורת נשלחה אוטומטית — ${tour.client_name}`,
          html: `<div dir="rtl" style="font-family:Arial,sans-serif;">תזכורת נשלחה אוטומטית ל-${tour.client_name} — ההזמנה מ-${tour.date || "—"} עדיין לא נחתמה.</div>`,
        });
        if (error) console.error("Sign reminder owner-notify error:", error.message || error);
      } catch (e) {
        console.error("Sign reminder owner-notify error:", e.message);
      }

      markAllSiblings();
      sent.push({ tour_id: tour.id, client_name: tour.client_name });
    }

    return Response.json({ success: true, sent: sent.length, details: sent });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
