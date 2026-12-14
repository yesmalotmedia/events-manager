"use client";
import { useEffect, useState } from "react";

const REFRESH_MS = 60_000;

export default function RegistrationsPage() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const load = async () => {
    try {
      const res = await fetch("/api/registrations");
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      setData(json);
      setError("");
    } catch (e) {
      setError(e.message);
    }
  };

  useEffect(() => {
    load();
    const id = setInterval(load, REFRESH_MS);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold text-stone-900 mb-1">נרשמים לסיורי שישי</h1>
      <p className="text-sm text-stone-500 mb-6">
        מתעדכן אוטומטית כל דקה מתוך גיליון ההרשמה
        {data?.generatedAt && (
          <> · עודכן לאחרונה {new Date(data.generatedAt).toLocaleTimeString("he-IL")}</>
        )}
      </p>

      {error && <div className="text-red-600 text-sm mb-4">שגיאה: {error}</div>}

      {!data && !error && <div className="text-stone-500">טוען...</div>}

      {data?.upcoming?.length === 0 && (
        <div className="text-stone-500">אין נרשמים לסיורים עתידיים כרגע.</div>
      )}

      {data?.upcoming?.length > 0 && (
        <div className="rounded-xl border border-stone-200 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-stone-50">
              <tr>
                <th className="text-right px-4 py-3 font-medium text-stone-600">תאריך</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600">נרשמים</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600">משתתפים</th>
              </tr>
            </thead>
            <tbody>
              {data.upcoming.map((row) => (
                <tr key={row.date} className="border-t border-stone-100">
                  <td className="px-4 py-3 font-medium text-stone-900">{row.date}</td>
                  <td className="px-4 py-3 text-stone-700">{row.registrants}</td>
                  <td className="px-4 py-3 text-stone-700">{row.participants}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
