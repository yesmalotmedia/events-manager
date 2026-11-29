"use client";
import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSession } from "next-auth/react";

const MONTHS_HE = ['', 'ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני',
  'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];

// Groups a supplier's debt lines (see getSupplierBalances) by the month of
// the tour's date, each with a subtotal — newest month first, since that's
// what Miel checks most often.
function groupLinesByMonth(lines) {
  const groups = {};
  for (const l of lines) {
    const parts = (l.date || "").split("/");
    const key = parts.length >= 3 ? `${parts[1]}/${parts[2]}` : "לא ידוע";
    if (!groups[key]) groups[key] = { lines: [], total: 0 };
    groups[key].lines.push(l);
    groups[key].total += l.amount;
  }
  return Object.entries(groups)
    .map(([key, g]) => {
      const [m, y] = key.split("/");
      const label = m && y ? `${MONTHS_HE[parseInt(m, 10)]} ${y}` : key;
      const sortKey = m && y ? `${y}${m}` : "0";
      return { key, label, sortKey, ...g };
    })
    .sort((a, b) => b.sortKey.localeCompare(a.sortKey));
}

export default function SuppliersPage() {
  const { data: session } = useSession();
  const isViewer = session?.user?.role === "viewer";
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({
    name: "",
    role: "",
    phone: "",
    email: "",
    my_rate: "",
    type: "תוכן",
  });
  const [saving, setSaving] = useState(false);

  const [expandedId, setExpandedId] = useState(null);
  const [paymentsCache, setPaymentsCache] = useState({});
  const [paymentForm, setPaymentForm] = useState({ amount: "", date: "", note: "" });
  const [savingPayment, setSavingPayment] = useState(false);

  const load = () => {
    fetch("/api/suppliers?withBalances=true")
      .then((r) => r.json())
      .then((data) => {
        setSuppliers(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  };
  useEffect(() => {
    load();
  }, []);

  const toggleExpand = async (id) => {
    if (expandedId === id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(id);
    setPaymentForm({ amount: "", date: "", note: "" });
    if (!paymentsCache[id]) {
      const res = await fetch(`/api/supplier-payments?supplier_id=${id}`);
      const data = await res.json();
      setPaymentsCache((c) => ({ ...c, [id]: Array.isArray(data) ? data : [] }));
    }
  };

  // Used both by the free-form "הוסף תשלום" form (amount/note from state)
  // and by the quick "✓ שולם" buttons on a single event or a whole month
  // (amount/note passed in directly) — all three are just a payment record
  // of some amount against this supplier; the ledger doesn't distinguish
  // how it was entered.
  const addPayment = async (supplierId, override) => {
    const amount = override?.amount ?? paymentForm.amount;
    if (!amount) return;
    setSavingPayment(true);
    await fetch("/api/supplier-payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplier_id: supplierId,
        amount,
        date: override?.date
          ? override.date
          : paymentForm.date
          ? paymentForm.date.split("-").reverse().join("/")
          : undefined,
        note: override?.note ?? paymentForm.note,
      }),
    });
    const res = await fetch(`/api/supplier-payments?supplier_id=${supplierId}`);
    const data = await res.json();
    setPaymentsCache((c) => ({ ...c, [supplierId]: Array.isArray(data) ? data : [] }));
    setPaymentForm({ amount: "", date: "", note: "" });
    setSavingPayment(false);
    load();
  };

  const deletePayment = async (paymentId, supplierId) => {
    await fetch(`/api/supplier-payments/${paymentId}`, { method: "DELETE" });
    const res = await fetch(`/api/supplier-payments?supplier_id=${supplierId}`);
    const data = await res.json();
    setPaymentsCache((c) => ({ ...c, [supplierId]: Array.isArray(data) ? data : [] }));
    load();
  };

  const set = (f) => (e) => setForm((p) => ({ ...p, [f]: e.target.value }));

  const startEdit = (s) => {
    setEditingId(s.id);
    setForm({
      name: s.name || "",
      role: s.role || "",
      phone: s.phone || "",
      email: s.email || "",
      my_rate: s.my_rate || s.default_rate || "",
      type: s.type || "תוכן",
    });
    setShowForm(true);
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({
      name: "",
      role: "",
      phone: "",
      email: "",
      my_rate: "",
      type: "תוכן",
    });
    setShowForm(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const url = editingId ? `/api/suppliers/${editingId}` : "/api/suppliers";
    const method = editingId ? "PUT" : "POST";
    await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    resetForm();
    setSaving(false);
    load();
  };

  const handleDelete = async (id, name) => {
    if (!confirm(`למחוק את ${name}?`)) return;
    await fetch(`/api/suppliers/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">ספקים</h1>
          <p className="text-stone-500 text-sm mt-1">
            {suppliers.length} ספקים
          </p>
        </div>
        {!isViewer && (
          <button
            onClick={() => {
              resetForm();
              setShowForm(true);
            }}
            className="btn-primary"
          >
            + ספק חדש
          </button>
        )}
      </div>

      {showForm && !isViewer && (
        <div className="card p-5">
          <h3 className="font-semibold text-stone-700 text-sm mb-4">
            {editingId ? "עריכת ספק" : "ספק חדש"}
          </h3>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
              <div>
                <label className="label">שם *</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={set("name")}
                  required
                />
              </div>
              <div>
                <label className="label">תפקיד</label>
                <input
                  className="input"
                  value={form.role}
                  onChange={set("role")}
                />
              </div>
              <div>
                <label className="label">טלפון</label>
                <input
                  className="input"
                  value={form.phone}
                  onChange={set("phone")}
                />
              </div>
              <div>
                <label className="label">עלות אמיתית (₪)</label>
                <input
                  className="input"
                  type="number"
                  value={form.my_rate}
                  onChange={set("my_rate")}
                />
              </div>
              <div>
                <label className="label">סוג</label>
                <select
                  className="input"
                  value={form.type}
                  onChange={set("type")}
                >
                  <option value="תוכן">תוכן</option>
                  <option value="ספק חיצוני">ספק חיצוני</option>
                </select>
              </div>
              <div className="flex items-end gap-2">
                <button
                  type="submit"
                  disabled={saving}
                  className="btn-primary text-xs"
                >
                  {saving ? "שומר..." : editingId ? "עדכן" : "שמור"}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="btn-secondary text-xs"
                >
                  ביטול
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      <div className="card overflow-hidden">
       <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr
              className="border-b border-stone-100"
              style={{ background: "#F5F0E8" }}
            >
              <th className="text-right px-4 py-3 font-medium text-stone-600">
                שם
              </th>
              <th className="text-right px-4 py-3 font-medium text-stone-600">
                תפקיד
              </th>
              <th className="text-right px-4 py-3 font-medium text-stone-600">
                טלפון
              </th>
              <th className="text-right px-4 py-3 font-medium text-stone-600">
                עלות אמיתית
              </th>
              <th className="text-right px-4 py-3 font-medium text-stone-600">
                סוג
              </th>
              <th className="text-right px-4 py-3 font-medium text-stone-600">
                יתרה לספק
              </th>
              <th className="px-4 py-3"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-stone-50">
            {loading && (
              <tr>
                <td colSpan={7} className="text-center py-8 text-stone-400">
                  טוען...
                </td>
              </tr>
            )}
            {!loading && suppliers.length === 0 && (
              <tr>
                <td colSpan={7} className="text-center py-8 text-stone-400">
                  אין ספקים
                </td>
              </tr>
            )}
            {suppliers.map((s) => {
              const expanded = expandedId === s.id;
              const payments = paymentsCache[s.id] || [];
              const balance = s.balance ?? 0;
              return (
              <React.Fragment key={s.id}>
              <tr
                className="hover:bg-stone-50 cursor-pointer"
                onClick={() => toggleExpand(s.id)}
              >
                <td className="px-4 py-3 font-medium text-stone-800">
                  {s.name}
                </td>
                <td className="px-4 py-3 text-stone-500">{s.role || "—"}</td>
                <td className="px-4 py-3 text-stone-500">{s.phone || "—"}</td>
                <td className="px-4 py-3 text-stone-600">
                  {s.my_rate || s.default_rate
                    ? `₪${parseFloat(s.my_rate || s.default_rate).toLocaleString("he-IL")}`
                    : "—"}
                </td>
                <td className="px-4 py-3 text-stone-500 text-xs">
                  {s.type || "תוכן"}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`font-medium ${balance > 0 ? "text-red-600" : "text-stone-500"}`}
                  >
                    ₪{balance.toLocaleString("he-IL")}
                  </span>
                  <span className="text-stone-300 text-xs mr-1">
                    {expanded ? "▲" : "▼"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  {!isViewer && (
                    <div className="flex gap-2 justify-end" onClick={(e) => e.stopPropagation()}>
                      <button
                        onClick={() => startEdit(s)}
                        className="btn-secondary text-xs"
                      >
                        עריכה
                      </button>
                      <button
                        onClick={() => handleDelete(s.id, s.name)}
                        className="btn-danger text-xs"
                      >
                        מחק
                      </button>
                    </div>
                  )}
                </td>
              </tr>
              {expanded && (
                <tr>
                  <td colSpan={7} className="px-4 py-4 bg-stone-50 border-t border-stone-100">
                    <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex gap-6 text-sm">
                        <div><span className="text-stone-400">חייב (אירועים שנשלחו לנהח"ש מ-1.10): </span>₪{(s.owed ?? 0).toLocaleString("he-IL")}</div>
                        <div><span className="text-stone-400">שולם: </span>₪{(s.paid ?? 0).toLocaleString("he-IL")}</div>
                        <div className="font-medium"><span className="text-stone-400">יתרה: </span>₪{balance.toLocaleString("he-IL")}</div>
                      </div>

                      {(s.lines || []).length > 0 && (
                        <div className="text-xs border-t border-stone-200 pt-2 space-y-3">
                          {groupLinesByMonth(s.lines).map((group) => (
                            <div key={group.key} className="space-y-1">
                              <div className="flex items-center justify-between font-medium text-stone-700">
                                <span>{group.label} — ₪{group.total.toLocaleString("he-IL")}</span>
                                {!isViewer && (
                                  <button
                                    onClick={() =>
                                      addPayment(s.id, {
                                        amount: group.total,
                                        note: `${group.label} — כל החוב`,
                                      })
                                    }
                                    disabled={savingPayment}
                                    className="text-brand-600 hover:underline"
                                  >
                                    ✓ שולם החודש
                                  </button>
                                )}
                              </div>
                              {group.lines.map((l, i) => (
                                <div key={i} className="flex items-center justify-between pr-2">
                                  <Link
                                    href={`/tours/${l.tour_id}`}
                                    className="text-stone-700 hover:underline"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    {l.client_name} — {l.date}{l.time ? ` • ${l.time}` : ""}
                                  </Link>
                                  <div className="flex items-center gap-2">
                                    <span className="text-stone-600">₪{l.amount.toLocaleString("he-IL")}</span>
                                    {!isViewer && (
                                      <button
                                        onClick={() =>
                                          addPayment(s.id, {
                                            amount: l.amount,
                                            note: `${l.client_name} — ${l.date}`,
                                          })
                                        }
                                        disabled={savingPayment}
                                        className="text-stone-400 hover:text-brand-600"
                                      >
                                        ✓ שולם
                                      </button>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}

                      {!isViewer && (
                        <div className="flex gap-2 items-end">
                          <div>
                            <label className="label">סכום תשלום</label>
                            <input
                              className="input"
                              type="number"
                              value={paymentForm.amount}
                              onChange={(e) => setPaymentForm((f) => ({ ...f, amount: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="label">תאריך</label>
                            <input
                              className="input"
                              type="date"
                              value={paymentForm.date}
                              onChange={(e) => setPaymentForm((f) => ({ ...f, date: e.target.value }))}
                            />
                          </div>
                          <div>
                            <label className="label">הערה</label>
                            <input
                              className="input"
                              value={paymentForm.note}
                              onChange={(e) => setPaymentForm((f) => ({ ...f, note: e.target.value }))}
                            />
                          </div>
                          <button
                            onClick={() => addPayment(s.id)}
                            disabled={savingPayment}
                            className="btn-primary text-xs"
                          >
                            {savingPayment ? "שומר..." : "הוסף תשלום"}
                          </button>
                        </div>
                      )}

                      {payments.length > 0 && (
                        <div className="text-xs space-y-1 pt-2 border-t border-stone-200">
                          {payments.map((p) => (
                            <div key={p.id} className="flex items-center justify-between">
                              <span className="text-stone-600">
                                {p.date} — ₪{parseFloat(p.amount).toLocaleString("he-IL")}
                                {p.note ? ` (${p.note})` : ""}
                              </span>
                              {!isViewer && (
                                <button
                                  onClick={() => deletePayment(p.id, s.id)}
                                  className="text-stone-300 hover:text-red-500"
                                >
                                  ✕
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              )}
              </React.Fragment>
              );
            })}
          </tbody>
        </table>
       </div>
      </div>
    </div>
  );
}
