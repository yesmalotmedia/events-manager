import { google } from "googleapis";

export const dynamic = "force-dynamic";

// Registrant counts for every upcoming Friday "לקראת שבת בצפת" tour, read
// live from the public-registration Google Form's response sheet (a
// different spreadsheet than the one tours.csv syncs to — see
// src/lib/sheetsSync.js for that one). Rows are not sorted by date and
// the same date can appear with two slightly different text variants in
// column G, so matching is done on the date digits only, not full text.
const REGISTRATIONS_SHEET_ID = "1dq2TFOUEpdOfIXa8QhOLA04bT_WCk1miXelgc8q_Jxs";
const TAB_NAME = "תגובות לטופס 1";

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
    scopes: ["https://www.googleapis.com/auth/spreadsheets.readonly"],
  });
}

function parseDdMmYyyy(str) {
  const [d, m, y] = str.split("/").map(Number);
  return new Date(y, m - 1, d);
}

export async function GET() {
  try {
    const auth = getAuth();
    const sheets = google.sheets({ version: "v4", auth });
    const res = await sheets.spreadsheets.values.get({
      spreadsheetId: REGISTRATIONS_SHEET_ID,
      range: `${TAB_NAME}!A2:G`,
    });
    const rows = res.data.values || [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const byDate = new Map();
    for (const r of rows) {
      const tourField = r[6] || "";
      const match = tourField.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
      if (!match) continue;
      const dateStr = match[1];
      const count = parseInt(r[5] || "0", 10);
      if (!count) continue; // 0 participants = cancelled by phone, per existing convention

      const phone = (r[3] || "").trim();
      if (!byDate.has(dateStr)) byDate.set(dateStr, { phones: new Set(), participants: 0 });
      const entry = byDate.get(dateStr);
      if (entry.phones.has(phone)) continue; // duplicate submission for the same person
      entry.phones.add(phone);
      entry.participants += count;
    }

    const upcoming = [...byDate.entries()]
      .map(([dateStr, { phones, participants }]) => ({
        date: dateStr,
        registrants: phones.size,
        participants,
        phones: [...phones].filter(Boolean),
        sortKey: parseDdMmYyyy(dateStr),
      }))
      .filter((r) => r.sortKey >= today)
      .sort((a, b) => a.sortKey - b.sortKey)
      .map(({ date, registrants, participants, phones }) => ({ date, registrants, participants, phones }));

    return Response.json({ upcoming, generatedAt: new Date().toISOString() });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
