import { google } from "googleapis";

function getAuth() {
  return new google.auth.GoogleAuth({
    credentials: {
      type: "service_account",
      project_id: "siurim",
      private_key_id: "0b85a3f04b0370c6ef5d58680b4b81d3b082136a",
      private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, "\n"),
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      client_id: "111616376855781113733",
      token_uri: "https://oauth2.googleapis.com/token",
    },
    scopes: ["https://www.googleapis.com/auth/calendar"],
  });
}

// Miel's own calendar, shared with the service account (with "make changes
// to events" permission) — a service account has no calendar of its own,
// it can only write to a calendar explicitly shared with it.
const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || process.env.ADMIN_EMAIL;
// The event itself is nominally 2 hours; the calendar block is padded 90
// minutes on each side (travel/setup, breakdown) — so it spans 1.5h before
// the stated time through 1.5h after the nominal 2h event ends. This is
// purely how the block looks in Calendar — tour.time itself is untouched.
const EVENT_DURATION_MINUTES = 120;
const BUFFER_MINUTES = 90;
const BANANA_COLOR_ID = "5";

function parseDMY(dateStr) {
  const [d, m, y] = (dateStr || "").split("/").map(Number);
  if (!d || !m || !y) return null;
  return { d, m, y };
}

function pad(n) {
  return String(n).padStart(2, "0");
}

function buildEventBody(tour) {
  const dmy = parseDMY(tour.date);
  if (!dmy) return null; // no date yet — nothing to put on the calendar
  const [hh, mm] = (tour.time || "09:00").split(":").map(Number);
  const eventStart = new Date(dmy.y, dmy.m - 1, dmy.d, hh || 0, mm || 0);
  const eventEnd = new Date(eventStart.getTime() + EVENT_DURATION_MINUTES * 60000);
  const blockStart = new Date(eventStart.getTime() - BUFFER_MINUTES * 60000);
  const blockEnd = new Date(eventEnd.getTime() + BUFFER_MINUTES * 60000);
  const toIso = (d) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}:00`;

  return {
    summary: `${tour.client_name || "אירוע"}${tour.event_type ? ` — ${tour.event_type}` : ""}`,
    location: tour.location || "",
    colorId: BANANA_COLOR_ID,
    description: [
      tour.contact_name ? `איש קשר: ${tour.contact_name}` : "",
      tour.contact_phone ? `טלפון: ${tour.contact_phone}` : "",
      tour.num_participants ? `משתתפים: ${tour.num_participants}` : "",
      tour.notes ? `הערות: ${tour.notes}` : "",
      `סטטוס: ${tour.status || ""}`,
    ]
      .filter(Boolean)
      .join("\n"),
    start: { dateTime: toIso(blockStart), timeZone: "Asia/Jerusalem" },
    end: { dateTime: toIso(blockEnd), timeZone: "Asia/Jerusalem" },
  };
}

// Creates or updates the calendar event for a tour and returns the event
// id to store on the tour record. Returns the existing id unchanged (or
// null) when there's no date/time to sync yet.
export async function syncTourToCalendar(tour) {
  if (!CALENDAR_ID) return tour.calendar_event_id || null;
  const eventBody = buildEventBody(tour);
  if (!eventBody) return tour.calendar_event_id || null;

  const auth = getAuth();
  const calendar = google.calendar({ version: "v3", auth });

  if (tour.calendar_event_id) {
    try {
      await calendar.events.update({
        calendarId: CALENDAR_ID,
        eventId: tour.calendar_event_id,
        requestBody: eventBody,
      });
      return tour.calendar_event_id;
    } catch (e) {
      // The event may have been removed directly in Calendar — fall
      // through and create a fresh one instead of failing the save.
      console.error("Calendar update failed, recreating:", e.message);
    }
  }

  const res = await calendar.events.insert({
    calendarId: CALENDAR_ID,
    requestBody: eventBody,
  });
  return res.data.id;
}

export async function deleteTourFromCalendar(tour) {
  if (!CALENDAR_ID || !tour.calendar_event_id) return;
  const auth = getAuth();
  const calendar = google.calendar({ version: "v3", auth });
  try {
    await calendar.events.delete({
      calendarId: CALENDAR_ID,
      eventId: tour.calendar_event_id,
    });
  } catch (e) {
    console.error("Calendar delete failed:", e.message);
  }
}
