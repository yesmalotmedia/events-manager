import crypto from "crypto";

// סיסמת ה-PDF של הצעת המחיר מתחלפת אוטומטית כל חודש, בלי שום cron/משימה
// מתוזמנת שצריכה "לעדכן" אותה בפועל - היא פשוט נגזרת (HMAC) מסוד קבוע
// (HIBA_QUOTE_PDF_SECRET, לא צריך לשנות אותו ידנית אף פעם) יחד עם מחרוזת
// "שנה-חודש" נוכחית, כך שהשרת מחשב בכל בקשה מחדש מה הסיסמה התקפה כרגע.
function periodKey(date) {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function getCurrentQuotePdfPassword(date = new Date()) {
  const secret = process.env.HIBA_QUOTE_PDF_SECRET || "hiba-dev-secret-change-me";
  const hash = crypto.createHmac("sha256", secret).update(periodKey(date)).digest("hex");
  const num = parseInt(hash.slice(0, 8), 16) % 1000000;
  return String(num).padStart(6, "0");
}
