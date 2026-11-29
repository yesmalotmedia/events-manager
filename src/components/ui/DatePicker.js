"use client";
import { useEffect, useRef, useState } from "react";

const DAY_LABELS = ["א", "ב", "ג", "ד", "ה", "ו", "ש"];
const MONTH_NAMES = [
  "ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני",
  "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר",
];

function parseDMY(str) {
  if (!str) return null;
  const [d, m, y] = str.split("/").map(Number);
  if (!d || !m || !y) return null;
  return new Date(y, m - 1, d);
}

function formatDMY(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

// Calendar-only date input — the trigger is a button, not a text field, so
// there is no way to type an arbitrary/invalid date, only pick a real one.
export default function DatePicker({
  value,
  onChange,
  accent = "#2C4A7C",
  placeholder = "בחר תאריך",
  className = "input",
  style = {},
}) {
  const [open, setOpen] = useState(false);
  const selected = parseDMY(value);
  const [viewDate, setViewDate] = useState(selected || new Date());
  const ref = useRef(null);

  useEffect(() => {
    if (selected) setViewDate(selected);
  }, [value]);

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();
  const startOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const cells = [];
  for (let i = 0; i < startOffset; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const selectDay = (d) => {
    onChange(formatDMY(new Date(year, month, d)));
    setOpen(false);
  };

  const isSameDay = (d) =>
    !!selected &&
    selected.getDate() === d &&
    selected.getMonth() === month &&
    selected.getFullYear() === year;

  const isToday = (d) =>
    !!d && new Date(year, month, d).getTime() === today.getTime();

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className={`${className} flex items-center justify-between gap-2`}
        style={style}
      >
        <span className={value ? "" : "text-stone-400"}>
          {value || placeholder}
        </span>
        <span className="text-stone-400">📅</span>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 bg-white rounded-xl shadow-lg border border-stone-200 p-3 w-72">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month - 1, 1))}
              className="px-2 py-1 text-stone-500 hover:text-stone-800"
            >
              ‹
            </button>
            <div className="text-sm font-semibold text-stone-700">
              {MONTH_NAMES[month]} {year}
            </div>
            <button
              type="button"
              onClick={() => setViewDate(new Date(year, month + 1, 1))}
              className="px-2 py-1 text-stone-500 hover:text-stone-800"
            >
              ›
            </button>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center text-xs text-stone-400 mb-1">
            {DAY_LABELS.map((l) => (
              <div key={l}>{l}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1">
            {cells.map((d, i) => (
              <button
                key={i}
                type="button"
                disabled={!d}
                onClick={() => d && selectDay(d)}
                className={`h-8 rounded-lg text-sm flex items-center justify-center ${
                  d && !isSameDay(d) ? "hover:bg-stone-100" : ""
                }`}
                style={
                  !d
                    ? { visibility: "hidden" }
                    : isSameDay(d)
                      ? { background: accent, color: "white", fontWeight: 600 }
                      : isToday(d)
                        ? { border: `1px solid ${accent}`, color: accent }
                        : {}
                }
              >
                {d || ""}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
