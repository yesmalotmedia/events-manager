"use client";
import { useEffect, useMemo, useState } from "react";
import manifest from "@/lib/hibaGalleryManifest.json";

// נבחרו מראש כברירת מחדל - תוצאה של סינון ידני קודם (תמונות הופעה בלבד, לא
// תמונות אבסטרקטיות/ציוד/קהל בלבד). אפשר פשוט לשנות סימון ולשמור מחדש.
const DEFAULT_SELECTED = [
  "md-A7406726.jpg", "md-A7406750.jpg", "md-A7406766.jpg", "md-A7406789.jpg",
  "md-A7406810.jpg", "md-A7406844.jpg", "md-A7406874.jpg", "md-A7406889.jpg",
  "en-אינזואגדה דורה-216.jpg", "en-אינזואגדה דורה-219.jpg", "en-אינזואגדה דורה-226.jpg",
  "en-אינזואגדה דורה-230.jpg", "en-אינזואגדה דורה-232.jpg", "en-אינזואגדה דורה-238.jpg",
  "en-אינזואגדה דורה-243.jpg", "en-אינזואגדה דורה-249.jpg",
  "al-IMG_8230.jpg", "al-IMG_8234.jpg", "al-IMG_8237.jpg", "al-IMG_8240.jpg",
  "al-IMG_8243.jpg", "al-IMG_8246.jpg", "al-IMG_8250.jpg", "al-IMG_8256.jpg",
  "al-IMG_8262.jpg", "al-IMG_8265.jpg", "al-IMG_8268.jpg", "al-IMG_8273.jpg",
  "al-DSC04697.jpg", "al-DSC04738.jpg",
];

export default function HibaGalleryReviewPage() {
  const [selected, setSelected] = useState(() => new Set(DEFAULT_SELECTED));
  const [filter, setFilter] = useState("הכל");
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);
  const [quotePassword, setQuotePassword] = useState(null);

  useEffect(() => {
    fetch("/api/hiba-epk/current-password")
      .then((res) => res.json())
      .then((data) => setQuotePassword(data.password))
      .catch(() => {});
  }, []);

  const sources = useMemo(() => ["הכל", ...new Set(manifest.map((m) => m.source))], []);
  const visible = useMemo(
    () => (filter === "הכל" ? manifest : manifest.filter((m) => m.source === filter)),
    [filter]
  );

  function toggle(id) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function selectAllVisible() {
    setSelected((prev) => {
      const next = new Set(prev);
      visible.forEach((m) => next.add(m.id));
      return next;
    });
  }

  function clearVisible() {
    setSelected((prev) => {
      const next = new Set(prev);
      visible.forEach((m) => next.delete(m.id));
      return next;
    });
  }

  async function save() {
    setSaving(true);
    setStatus(null);
    try {
      const res = await fetch("/api/hiba-epk/gallery-review", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ selected: [...selected] }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "שגיאה בשמירה");
      setStatus(`נשמר בהצלחה - ${data.count} תמונות בגלריה.`);
    } catch (e) {
      setStatus(`שגיאה: ${e.message}`);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="p-6">
      <div className="sticky top-0 z-10 bg-white/95 backdrop-blur border-b pb-4 mb-4 -mx-6 px-6">
        <h1 className="text-xl font-bold mb-2">בחירת תמונות לגלריית היבא</h1>
        <p className="text-sm text-gray-600 mb-3">
          {selected.size} תמונות מסומנות מתוך {manifest.length}. לחיצה על תמונה מסמנת/מבטלת סימון.
        </p>
        <p className="text-sm mb-3">
          סיסמת הצעת המחיר (PDF) הנוכחית, מתחלפת אוטומטית כל שבוע:{" "}
          <span className="font-mono font-bold bg-gray-100 px-2 py-0.5 rounded">
            {quotePassword ?? "..."}
          </span>
        </p>
        <div className="flex flex-wrap items-center gap-2 mb-2">
          {sources.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1 rounded-full text-sm border ${
                filter === s ? "bg-gray-900 text-white" : "bg-white text-gray-700"
              }`}
            >
              {s}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button onClick={selectAllVisible} className="px-3 py-1 rounded border text-sm">
            סמן הכל (בתצוגה הנוכחית)
          </button>
          <button onClick={clearVisible} className="px-3 py-1 rounded border text-sm">
            בטל סימון (בתצוגה הנוכחית)
          </button>
          <button
            onClick={save}
            disabled={saving || selected.size === 0}
            className="px-4 py-1.5 rounded bg-green-600 text-white text-sm font-semibold disabled:opacity-50"
          >
            {saving ? "שומר..." : "שמור כגלריה באתר"}
          </button>
          {status && <span className="text-sm">{status}</span>}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
        {visible.map((m) => {
          const isSelected = selected.has(m.id);
          return (
            <button
              key={m.id}
              onClick={() => toggle(m.id)}
              className={`relative aspect-square rounded-lg overflow-hidden border-4 ${
                isSelected ? "border-green-500" : "border-transparent"
              }`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.src} alt="" className="w-full h-full object-cover" loading="lazy" />
              <div className="absolute top-1 left-1 bg-black/60 text-white text-[10px] px-1.5 py-0.5 rounded">
                {m.source}
              </div>
              {isSelected && (
                <div className="absolute inset-0 bg-green-500/10 flex items-start justify-end p-1">
                  <div className="bg-green-500 text-white rounded-full w-5 h-5 flex items-center justify-center text-xs">
                    ✓
                  </div>
                </div>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
