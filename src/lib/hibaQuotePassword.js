import crypto from "crypto";

// סיסמת ה-PDF של הצעת המחיר מתחלפת אוטומטית כל שבוע, בלי שום cron/משימה
// מתוזמנת שצריכה "לעדכן" אותה בפועל - היא פשוט נגזרת (HMAC) מסוד קבוע
// (HIBA_QUOTE_PDF_SECRET, לא צריך לשנות אותו ידנית אף פעם) יחד עם מספר
// השבוע הנוכחי (UTC, מאז epoch), כך שהשרת מחשב בכל בקשה מחדש מה הסיסמה
// התקפה כרגע.
const WEEK_MS = 7 * 24 * 60 * 60 * 1000;
function periodKey(date) {
  return String(Math.floor(date.getTime() / WEEK_MS));
}

export function getCurrentQuotePdfPassword(date = new Date()) {
  const secret = process.env.HIBA_QUOTE_PDF_SECRET || "hiba-dev-secret-change-me";
  const hash = crypto.createHmac("sha256", secret).update(periodKey(date)).digest("hex");
  const num = parseInt(hash.slice(0, 8), 16) % 1000000;
  return String(num).padStart(6, "0");
}
