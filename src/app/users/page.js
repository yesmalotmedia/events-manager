"use client";
import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";

const EMPTY_FORM = { name: "", email: "", password: "" };

export default function UsersPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const load = () => {
    fetch("/api/users")
      .then((r) => r.json())
      .then((data) => {
        setUsers(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  };

  useEffect(() => {
    if (status === "authenticated" && session?.user?.role !== "admin") {
      router.replace("/");
      return;
    }
    if (status === "authenticated") load();
  }, [status, session]);

  const addUser = async () => {
    if (!form.email || !form.password) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setForm(EMPTY_FORM);
      setShowForm(false);
      load();
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const removeUser = async (id) => {
    await fetch(`/api/users/${id}`, { method: "DELETE" });
    load();
  };

  if (status === "loading" || loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-stone-400 text-sm">טוען...</div>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold text-stone-900">משתמשים</h1>
        <p className="text-stone-600 text-sm mt-1">
          הוספת גישת צפייה בלבד — חשבונאות, ספקים ואירועים (כולל אירוע בודד), בלי אפשרות לערוך או לשלוח דבר.
        </p>
      </div>

      <div className="card">
        <div className="px-6 py-4 border-b border-stone-100 flex items-center justify-between">
          <h2 className="font-semibold text-stone-900">משתמשי צפייה</h2>
          {!showForm && (
            <button onClick={() => setShowForm(true)} className="btn-primary text-xs">
              + משתמש חדש
            </button>
          )}
        </div>

        {showForm && (
          <div className="p-6 border-b border-stone-100 space-y-3">
            <input
              className="input w-full"
              placeholder="שם"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
            <input
              className="input w-full"
              placeholder="מייל"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
            />
            <input
              className="input w-full"
              placeholder="סיסמה"
              type="password"
              value={form.password}
              onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            />
            {error && <div className="text-red-500 text-xs">{error}</div>}
            <div className="flex gap-2">
              <button onClick={addUser} disabled={saving} className="btn-primary text-xs">
                {saving ? "שומר..." : "הוסף"}
              </button>
              <button
                onClick={() => {
                  setShowForm(false);
                  setForm(EMPTY_FORM);
                  setError("");
                }}
                className="btn-secondary text-xs"
              >
                ביטול
              </button>
            </div>
          </div>
        )}

        <div className="divide-y divide-stone-50">
          {users.length === 0 && (
            <div className="px-6 py-8 text-center text-stone-400 text-sm">
              אין משתמשי צפייה עדיין
            </div>
          )}
          {users.map((u) => (
            <div key={u.id} className="flex items-center justify-between px-6 py-4">
              <div>
                <div className="font-medium text-stone-800">{u.name || u.email}</div>
                <div className="text-stone-400 text-xs">{u.email}</div>
              </div>
              <button
                onClick={() => removeUser(u.id)}
                className="text-red-400 hover:text-red-600 text-xs"
              >
                הסר גישה
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
