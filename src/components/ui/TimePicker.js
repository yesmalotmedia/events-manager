"use client";
import { useEffect, useRef, useState } from "react";

// Ordered 08 → 23 then 00, instead of the usual 00 → 23 — events run from
// the morning through midnight, so the pre-dawn hours (01-07) are dropped
// rather than shown first or buried in the middle of the list.
const HOURS = [
  ...Array.from({ length: 16 }, (_, i) => String(i + 8).padStart(2, "0")),
  "00",
];
const MINUTES = ["00", "15", "30", "45"];

// Click-only time input — the trigger is a button, not a text field, so
// there is no way to type an arbitrary/invalid time, only pick a real one.
export default function TimePicker({
  value,
  onChange,
  accent = "#2C4A7C",
  placeholder = "בחר שעה",
  className = "input",
  style = {},
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const [h, m] = (value || "").split(":");

  useEffect(() => {
    if (!open) return;
    const onClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  // Stored/displayed without a leading zero on the hour (e.g. "8:00", not
  // "08:00") — HOURS itself stays zero-padded only so "00" sorts last.
  const pickHour = (hour) => onChange(`${parseInt(hour, 10)}:${m || "00"}`);
  const pickMinute = (min) => {
    onChange(`${h ? parseInt(h, 10) : 0}:${min}`);
    setOpen(false);
  };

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
        <span className="text-stone-400">🕒</span>
      </button>
      {open && (
        <div className="absolute z-30 mt-1 bg-white rounded-xl shadow-lg border border-stone-200 p-2 flex gap-2 w-40">
          <div className="flex-1 max-h-48 overflow-y-auto space-y-0.5">
            {HOURS.map((hh) => {
              const selected = h !== undefined && parseInt(h, 10) === parseInt(hh, 10);
              return (
                <button
                  key={hh}
                  type="button"
                  onClick={() => pickHour(hh)}
                  className={`w-full text-center py-1.5 rounded-lg text-sm ${!selected ? "hover:bg-stone-100" : ""}`}
                  style={selected ? { background: accent, color: "white", fontWeight: 600 } : {}}
                >
                  {parseInt(hh, 10)}
                </button>
              );
            })}
          </div>
          <div className="flex-1 space-y-0.5">
            {MINUTES.map((mm) => (
              <button
                key={mm}
                type="button"
                onClick={() => pickMinute(mm)}
                className={`w-full text-center py-1.5 rounded-lg text-sm ${m !== mm ? "hover:bg-stone-100" : ""}`}
                style={m === mm ? { background: accent, color: "white", fontWeight: 600 } : {}}
              >
                {mm}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
