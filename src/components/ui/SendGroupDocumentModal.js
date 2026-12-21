"use client";
import { useEffect, useState } from "react";

// Consolidated invitation: one signature link + one combined PDF covering
// several tours of the same client (e.g. a recurring series booked as
// separate events). Each tour keeps its own status/accounting/payment
// request entirely untouched until the client signs — only then do all the
// selected tours' statuses update together, via /api/sign/complete's group
// branch. This never touches the single-tour SendDocumentModal flow.
export default function SendGroupDocumentModal({ tour, onClose, onSent }) {
  const [step, setStep] = useState("loading");
  const [siblings, setSiblings] = useState([]);
  const [selected, setSelected] = useState({});
  const [error, setError] = useState("");
  const [signUrl, setSignUrl] = useState("");

  useEffect(() => {
    const q = encodeURIComponent(tour.client_name || "");
    fetch(`/api/tours?search=${q}`)
      .then((r) => r.json())
      .then((data) => {
        const list = Array.isArray(data) ? data : [];
        const sameClient = list.filter((t) =>
          tour.client_id
            ? t.client_id === tour.client_id
            : t.client_name === tour.client_name,
        );
        sameClient.sort((a, b) => {
          const da = (a.date || "").split("/").reverse().join("");
          const db = (b.date || "").split("/").reverse().join("");
          return da.localeCompare(db);
        });
        setSiblings(sameClient);
        const initial = {};
        sameClient.forEach((t) => {
          initial[t.id] = t.status !== "הזמנה אושרה";
        });
        setSelected(initial);
        setStep("select");
      })
      .catch((e) => {
        setError(e.message);
        setStep("error");
      });
  }, [tour]);

  const chosen = siblings.filter((t) => selected[t.id]);
  const total = chosen.reduce((s, t) => s + (parseFloat(t.total_amount) || 0), 0);
  const toClient = tour.contact_email || "";
  const toMe = "miel1983@gmail.com";

  const toggle = (id) => setSelected((s) => ({ ...s, [id]: !s[id] }));

  const handleSend = async () => {
    setStep("sending");
    try {
      const tourIds = chosen.map((t) => t.id);

      // 1. Create group sign link
      const signRes = await fetch("/api/sign/group", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourIds }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) throw new Error(signData.error);
      const url = signData.signUrl;
      setSignUrl(url);

      // 2. Send sign link to client (no PDF) — reuses the single-tour
      // send-email endpoint unmodified; it only needs one tour id to
      // theme/subject the email, and skipPdf means no per-tour PDF logic
      // runs at all.
      if (toClient) {
        const clientRes = await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tourId: chosen[0].id,
            type: "order",
            toClient,
            toMe: "",
            subject: `רוח צפת | הזמנה מרוכזת — ${chosen.length} אירועים — לחתימה`,
            message: `שלום,\n\nלאישור וחתימה דיגיטלית על ההזמנה המרוכזת (${chosen.length} אירועים), לחצו על הכפתור למטה.\n\nבברכה,\nרוח צפת`,
            ctaUrl: url,
            ctaLabel: "לחתימה על ההזמנה המרוכזת",
            skipPdf: true,
          }),
        });
        const clientData = await clientRes.json();
        if (!clientRes.ok) throw new Error(clientData.error);
      }

      // 3. Send combined PDF to me only
      const meRes = await fetch("/api/send-email-group", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tourIds,
          toMe,
          subject: `רוח צפת | הזמנה מרוכזת (${chosen.length} אירועים) — נשלחה ל${tour.client_name}`,
          message: `הזמנה מרוכזת נשלחה ל${tour.client_name} לאישור וחתימה — ${chosen.length} אירועים, סה"כ ₪${total.toLocaleString("he-IL")}.`,
        }),
      });
      const meData = await meRes.json();
      if (!meRes.ok) throw new Error(meData.error);

      // 4. Update each selected tour's status — same per-tour PUT already
      // used everywhere else, just looped.
      await Promise.all(
        tourIds.map((id) =>
          fetch(`/api/tours/${id}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status: "נשלחה הזמנה" }),
          }),
        ),
      );

      setStep("done");
      if (onSent) onSent();
    } catch (e) {
      setError(e.message);
      setStep("error");
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md mx-4 overflow-hidden">
        <div className="px-6 py-5 text-white" style={{ background: "#2C4A7C" }}>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-bold text-lg">הזמנה מרוכזת</h2>
              <p className="text-xs mt-0.5" style={{ color: "#B8860B" }}>
                {tour.client_name}
              </p>
            </div>
            <button onClick={onClose} className="text-white/60 hover:text-white text-xl">
              ✕
            </button>
          </div>
        </div>

        <div className="p-6">
          {step === "loading" && (
            <div className="py-8 text-center text-stone-500 text-sm">טוען אירועים...</div>
          )}

          {step === "select" && (
            <div className="space-y-4">
              <p className="text-sm text-stone-600">
                בחר/י אילו אירועים של {tour.client_name} ייכללו בהזמנה המרוכזת —
                חתימה אחת תאשר את כולם, וכל אחד ימשיך להתנהל בנפרד לצורכי דיווח והנהלת חשבונות.
              </p>
              <div className="space-y-1 max-h-72 overflow-y-auto">
                {siblings.length === 0 && (
                  <div className="text-xs text-stone-400 py-4 text-center">
                    לא נמצאו אירועים נוספים ללקוח זה
                  </div>
                )}
                {siblings.map((t) => (
                  <label
                    key={t.id}
                    className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-stone-50 cursor-pointer text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={!!selected[t.id]}
                      onChange={() => toggle(t.id)}
                    />
                    <span className="flex-1">
                      {t.date}
                      {t.time ? ` ${t.time}` : ""} — {t.event_type}
                    </span>
                    <span style={{ color: "#2C4A7C" }} className="font-medium">
                      ₪{parseFloat(t.total_amount || 0).toLocaleString("he-IL")}
                    </span>
                  </label>
                ))}
              </div>
              <div className="flex justify-between text-sm font-bold pt-2 border-t border-stone-100">
                <span>סה"כ ({chosen.length} אירועים)</span>
                <span style={{ color: "#2C4A7C" }}>₪{total.toLocaleString("he-IL")}</span>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  onClick={() => setStep("preview")}
                  disabled={chosen.length < 2}
                  className="flex-1 py-3 rounded-lg font-medium text-sm text-white disabled:opacity-40"
                  style={{ background: "#2C4A7C" }}
                >
                  המשך
                </button>
                <button onClick={onClose} className="btn-secondary">
                  ביטול
                </button>
              </div>
              {chosen.length < 2 && (
                <p className="text-xs text-amber-700">יש לבחור לפחות שני אירועים להזמנה מרוכזת.</p>
              )}
            </div>
          )}

          {step === "preview" && (
            <div className="space-y-4">
              <p className="text-sm text-stone-600">הפעולות הבאות יתבצעו:</p>
              <div className="space-y-2">
                {[
                  { icon: "✍️", text: `קישור חתימה אחד (ל-${chosen.length} אירועים) ישלח ללקוח` },
                  { icon: "📄", text: "PDF מרוכז של כל האירועים ישלח אליך בלבד" },
                  { icon: "📊", text: 'סטטוס כל אירוע שנבחר יתעדכן ל"נשלחה הזמנה"' },
                ].map(({ icon, text }) => (
                  <div
                    key={text}
                    className="flex items-center gap-3 bg-stone-50 rounded-lg px-4 py-3 text-sm text-stone-700"
                  >
                    <span>{icon}</span>
                    <span>{text}</span>
                  </div>
                ))}
              </div>

              <div className="rounded-lg px-4 py-3 space-y-1 text-sm" style={{ background: "#eef3fa" }}>
                {toClient ? (
                  <div className="flex justify-between">
                    <span className="text-stone-500">קישור ללקוח</span>
                    <span className="font-medium" style={{ color: "#2C4A7C" }}>
                      {toClient}
                    </span>
                  </div>
                ) : (
                  <div className="text-amber-700 text-sm">⚠️ אין מייל ללקוח — קישור לא ישלח</div>
                )}
                <div className="flex justify-between">
                  <span className="text-stone-500">סכום כולל</span>
                  <span className="font-medium" style={{ color: "#2C4A7C" }}>
                    ₪{total.toLocaleString("he-IL")}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-stone-500">PDF אליי</span>
                  <span className="font-medium" style={{ color: "#2C4A7C" }}>
                    {toMe}
                  </span>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  onClick={handleSend}
                  className="flex-1 py-3 rounded-lg font-medium text-sm text-white"
                  style={{ background: "#2C4A7C" }}
                >
                  שלח הזמנה מרוכזת
                </button>
                <button onClick={() => setStep("select")} className="btn-secondary">
                  חזרה
                </button>
              </div>
            </div>
          )}

          {step === "sending" && (
            <div className="py-8 text-center space-y-3">
              <div className="text-3xl animate-pulse">📤</div>
              <p className="text-stone-600 text-sm">שולח הזמנה מרוכזת...</p>
            </div>
          )}

          {step === "done" && (
            <div className="py-6 text-center space-y-4">
              <div className="text-4xl">✅</div>
              <div>
                <div className="font-bold text-lg" style={{ color: "#2C4A7C" }}>
                  ההזמנה המרוכזת נשלחה!
                </div>
                <p className="text-stone-500 text-sm mt-1">
                  קישור חתימה אחד נשלח ללקוח, PDF מרוכז נשלח אליך
                </p>
              </div>
              {signUrl && (
                <div className="bg-stone-50 rounded-lg p-3 text-xs text-stone-500 break-all">
                  {signUrl}
                </div>
              )}
              <button onClick={onClose} className="btn-primary">
                סגור
              </button>
            </div>
          )}

          {step === "error" && (
            <div className="py-6 text-center space-y-4">
              <div className="text-4xl">❌</div>
              <p className="text-red-600 text-sm">{error}</p>
              <div className="flex gap-2 justify-center">
                <button onClick={() => setStep("select")} className="btn-secondary">
                  נסה שוב
                </button>
                <button onClick={onClose} className="btn-danger">
                  סגור
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
