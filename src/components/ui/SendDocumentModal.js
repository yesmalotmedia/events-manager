"use client";
import { useState } from "react";

export default function SendDocumentModal({ tour, paymentRequests = [], onClose, onSent }) {
  // A single payment-request row (before any OTHER paying body was added)
  // is just the main orderer pre-filled by openAddPayer in the tour page —
  // same data as the tour's own fields, so there's nothing to choose yet.
  // Only 2+ rows represent a real choice of who this document is for.
  const needsSelection = paymentRequests.length > 1;
  const [step, setStep] = useState(needsSelection ? "select" : "preview");
  const [error, setError] = useState("");
  const [signUrl, setSignUrl] = useState("");
  const [selectedPrId, setSelectedPrId] = useState(
    paymentRequests.length === 1 ? paymentRequests[0].id : "",
  );

  const selectedPr =
    paymentRequests.length > 0
      ? paymentRequests.find((pr) => pr.id === selectedPrId) || null
      : null;

  // Everything below is addressed to — and shows the amount of — the one
  // paying body the user picked, not the tour's own default contact/total,
  // whenever a specific body was selected (split event).
  const effectiveClientName = selectedPr ? selectedPr.client_name : tour.client_name;
  const effectiveAmount = selectedPr ? selectedPr.amount : tour.total_amount;
  const toClient = (selectedPr ? selectedPr.contact_email : tour.contact_email) || "";
  const toMe = "miel1983@gmail.com";

  const handleSend = async () => {
    setStep("sending");
    try {
      // 1. Create sign link (tied to the selected paying body, if any)
      const signRes = await fetch("/api/sign", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tourId: tour.id, paymentRequestId: selectedPr?.id }),
      });
      const signData = await signRes.json();
      if (!signRes.ok) throw new Error(signData.error);
      const url = signData.signUrl;
      setSignUrl(url);

      // 2. Send sign link ONLY to client (no PDF)
      if (toClient) {
        const clientRes = await fetch("/api/send-email", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tourId: tour.id,
            type: "order",
            toClient,
            toMe: "",
            subject: `רוח צפת | ${tour.event_type} — הזמנה לחתימה`,
            message: `שלום,\n\nלאישור וחתימה דיגיטלית על ההזמנה, לחצו על הכפתור למטה.\n\nבברכה,\nרוח צפת`,
            ctaUrl: url,
            ctaLabel: "לחתימה על ההזמנה",
            skipPdf: true,
            paymentRequestId: selectedPr?.id,
          }),
        });
        const clientData = await clientRes.json();
        if (!clientRes.ok) throw new Error(clientData.error);
      }

      // 3. Send PDF to me only
      const meRes = await fetch("/api/send-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tourId: tour.id,
          type: "order",
          toClient: "",
          toMe,
          subject: `רוח צפת | ${tour.event_type} — הזמנה (נשלחה ל${effectiveClientName})`,
          message: `הזמנה נשלחה ל${effectiveClientName} לאישור וחתימה (₪${parseFloat(effectiveAmount || 0).toLocaleString("he-IL")}).`,
          ctaUrl: url,
          ctaLabel: "קישור לחתימה",
          paymentRequestId: selectedPr?.id,
        }),
      });
      const meData = await meRes.json();
      if (!meRes.ok) throw new Error(meData.error);

      // 4. Update tour status
      await fetch(`/api/tours/${tour.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "נשלחה הזמנה" }),
      });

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
              <h2 className="font-bold text-lg">שליחת הזמנה</h2>
              <p className="text-xs mt-0.5" style={{ color: "#B8860B" }}>
                {tour.client_name}
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-white/60 hover:text-white text-xl"
            >
              ✕
            </button>
          </div>
        </div>

        <div className="p-6">
          {step === "select" && (
            <div className="space-y-4">
              <p className="text-sm text-stone-600">
                האירוע מפוצל בין כמה גופים משלמים — למי לשלוח את ההזמנה הזו?
              </p>
              <div className="space-y-2">
                {paymentRequests.map((pr) => (
                  <button
                    key={pr.id}
                    onClick={() => {
                      setSelectedPrId(pr.id);
                      setStep("preview");
                    }}
                    className="w-full flex items-center justify-between bg-stone-50 hover:bg-stone-100 rounded-lg px-4 py-3 text-sm text-stone-700 transition-colors"
                  >
                    <span className="font-medium">{pr.client_name}</span>
                    <span style={{ color: "#2C4A7C" }}>
                      ₪{parseFloat(pr.amount || 0).toLocaleString("he-IL")}
                    </span>
                  </button>
                ))}
              </div>
              <button onClick={onClose} className="btn-secondary w-full">
                ביטול
              </button>
            </div>
          )}

          {step === "preview" && (
            <div className="space-y-4">
              {needsSelection && (
                <div
                  className="rounded-lg px-4 py-2 text-xs flex items-center justify-between"
                  style={{ background: "#F5F0E8", color: "#755F4D" }}
                >
                  <span>
                    נשלח עבור: <strong>{effectiveClientName}</strong>
                  </span>
                  <button
                    onClick={() => setStep("select")}
                    className="underline"
                    style={{ color: "#2C4A7C" }}
                  >
                    שנה
                  </button>
                </div>
              )}

              <p className="text-sm text-stone-600">הפעולות הבאות יתבצעו:</p>
              <div className="space-y-2">
                {[
                  { icon: "✍️", text: "קישור לחתימה ישלח ללקוח" },
                  { icon: "📄", text: "PDF של ההזמנה ישלח אליך בלבד" },
                  { icon: "📊", text: 'סטטוס יתעדכן ל"נשלחה הזמנה"' },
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

              <div
                className="rounded-lg px-4 py-3 space-y-1 text-sm"
                style={{ background: "#eef3fa" }}
              >
                {toClient ? (
                  <div className="flex justify-between">
                    <span className="text-stone-500">קישור ללקוח</span>
                    <span className="font-medium" style={{ color: "#2C4A7C" }}>
                      {toClient}
                    </span>
                  </div>
                ) : (
                  <div className="text-amber-700 text-sm">
                    ⚠️ אין מייל ללקוח — קישור לא ישלח
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-stone-500">סכום</span>
                  <span className="font-medium" style={{ color: "#2C4A7C" }}>
                    ₪{parseFloat(effectiveAmount || 0).toLocaleString("he-IL")}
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
                  שלח הזמנה
                </button>
                <button onClick={onClose} className="btn-secondary">
                  ביטול
                </button>
              </div>
            </div>
          )}

          {step === "sending" && (
            <div className="py-8 text-center space-y-3">
              <div className="text-3xl animate-pulse">📤</div>
              <p className="text-stone-600 text-sm">שולח הזמנה...</p>
            </div>
          )}

          {step === "done" && (
            <div className="py-6 text-center space-y-4">
              <div className="text-4xl">✅</div>
              <div>
                <div className="font-bold text-lg" style={{ color: "#2C4A7C" }}>
                  ההזמנה נשלחה!
                </div>
                <p className="text-stone-500 text-sm mt-1">
                  קישור חתימה נשלח ללקוח, PDF נשלח אליך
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
                <button
                  onClick={() => setStep("preview")}
                  className="btn-secondary"
                >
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
