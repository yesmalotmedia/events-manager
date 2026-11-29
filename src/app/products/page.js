"use client";
import { useEffect, useState, Fragment } from "react";

export default function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState({ name: "", category: "תוספת", client_price: "", description: "" });
  const [saving, setSaving] = useState(false);

  // Default suppliers (e.g. היבא's usual 2 musicians) — expanded per product
  // on demand and cloned into a tour's cost lines whenever that product is
  // added there.
  const [expandedId, setExpandedId] = useState(null);
  const [defaultsByProduct, setDefaultsByProduct] = useState({});
  const [addingDefaultFor, setAddingDefaultFor] = useState(null);
  const [defaultForm, setDefaultForm] = useState({ supplier_id: "", quantity: "1", my_cost: "", notes: "" });

  const load = () => {
    fetch("/api/products")
      .then((r) => r.json())
      .then((data) => {
        setProducts(Array.isArray(data) ? data : []);
        setLoading(false);
      });
  };
  useEffect(() => {
    load();
    fetch("/api/suppliers")
      .then((r) => r.json())
      .then((data) => setSuppliers(Array.isArray(data) ? data : []));
  }, []);

  const toggleExpand = (productId) => {
    if (expandedId === productId) {
      setExpandedId(null);
      return;
    }
    setExpandedId(productId);
    setAddingDefaultFor(null);
    if (!defaultsByProduct[productId]) {
      fetch(`/api/products/${productId}/defaults`)
        .then((r) => r.json())
        .then((data) =>
          setDefaultsByProduct((m) => ({ ...m, [productId]: Array.isArray(data) ? data : [] })),
        );
    }
  };

  const openAddDefault = (productId) => {
    setDefaultForm({ supplier_id: "", quantity: "1", my_cost: "", notes: "" });
    setAddingDefaultFor(productId);
  };

  const addDefault = async (productId) => {
    const sup = suppliers.find((s) => s.id === defaultForm.supplier_id);
    if (!sup) return;
    const res = await fetch(`/api/products/${productId}/defaults`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        supplier_id: sup.id,
        supplier_name: sup.name,
        quantity: defaultForm.quantity || "1",
        my_cost: defaultForm.my_cost || "0",
        notes: defaultForm.notes || "",
      }),
    });
    const created = await res.json();
    setDefaultsByProduct((m) => ({
      ...m,
      [productId]: [...(m[productId] || []), created],
    }));
    setAddingDefaultFor(null);
  };

  const deleteDefault = async (productId, defaultId) => {
    await fetch(`/api/products/${productId}/defaults/${defaultId}`, { method: "DELETE" });
    setDefaultsByProduct((m) => ({
      ...m,
      [productId]: (m[productId] || []).filter((d) => d.id !== defaultId),
    }));
  };

  const resetForm = () => {
    setEditingId(null);
    setForm({ name: "", category: "תוספת", client_price: "", description: "" });
    setShowForm(false);
  };

  const startEdit = (p) => {
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category || "תוספת",
      client_price: p.client_price || "",
      description: p.description || "",
    });
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    const url = editingId ? `/api/products/${editingId}` : "/api/products";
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
    if (!confirm(`למחוק את "${name}"?`)) return;
    await fetch(`/api/products/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-stone-900">מוצרים</h1>
          <p className="text-stone-500 text-sm mt-1">
            {products.length} מוצרים — מה שהלקוח רואה ומשלם עבורו (למשל "קפה ומאפה"), בנפרד מעלויות הספקים האמיתיות
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowForm(true);
          }}
          className="btn-primary"
        >
          + מוצר חדש
        </button>
      </div>

      {showForm && (
        <div className="card p-5">
          <h3 className="font-semibold text-stone-700 text-sm mb-4">
            {editingId ? "עריכת מוצר" : "מוצר חדש"}
          </h3>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="label">שם המוצר *</label>
                <input
                  className="input"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  placeholder='למשל: "קפה ומאפה"'
                  required
                />
              </div>
              <div>
                <label className="label">קטגוריה</label>
                <select
                  className="input"
                  value={form.category}
                  onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                >
                  <option value="תוספת">תוספת</option>
                  <option value="טעימות">טעימות</option>
                  <option value="תוכן">תוכן (מוצג כ"הסיור", לא כתוספת)</option>
                </select>
              </div>
              <div>
                <label className="label">מחיר ללקוח (ליחידה)</label>
                <input
                  className="input"
                  type="number"
                  value={form.client_price}
                  onChange={(e) => setForm((f) => ({ ...f, client_price: e.target.value }))}
                />
              </div>
              <div className="flex items-end gap-2">
                <button type="submit" disabled={saving} className="btn-primary text-xs">
                  {saving ? "שומר..." : editingId ? "עדכן" : "שמור"}
                </button>
                <button type="button" onClick={resetForm} className="btn-secondary text-xs">
                  ביטול
                </button>
              </div>
            </div>
            <div className="mt-3">
              <label className="label">תיאור קצר (אופציונלי, יוצג ללקוח)</label>
              <input
                className="input"
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder='למשל: "כולל 2 נגנים" או "טעימת גבינות בוטיק"'
              />
            </div>
          </form>
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-stone-100" style={{ background: "#F5F0E8" }}>
                <th className="text-right px-4 py-3 font-medium text-stone-600">שם</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600">קטגוריה</th>
                <th className="text-right px-4 py-3 font-medium text-stone-600">מחיר ללקוח</th>
                <th className="px-4 py-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-50">
              {loading && (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-stone-400">טוען...</td>
                </tr>
              )}
              {!loading && products.length === 0 && (
                <tr>
                  <td colSpan={4} className="text-center py-8 text-stone-400">אין מוצרים</td>
                </tr>
              )}
              {products.map((p) => (
                <Fragment key={p.id}>
                  <tr className="hover:bg-stone-50">
                    <td className="px-4 py-3 font-medium text-stone-800">
                      {p.name}
                      {p.description && (
                        <div className="text-xs font-normal text-stone-400 mt-0.5">{p.description}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-stone-500 text-xs">{p.category || "תוספת"}</td>
                    <td className="px-4 py-3 text-stone-600">
                      ₪{parseFloat(p.client_price || 0).toLocaleString("he-IL")}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2 justify-end">
                        <button onClick={() => toggleExpand(p.id)} className="btn-secondary text-xs">
                          ספקים דיפולטיביים
                        </button>
                        <button onClick={() => startEdit(p)} className="btn-secondary text-xs">עריכה</button>
                        <button onClick={() => handleDelete(p.id, p.name)} className="btn-danger text-xs">מחק</button>
                      </div>
                    </td>
                  </tr>
                  {expandedId === p.id && (
                    <tr>
                      <td colSpan={4} className="px-4 py-4 bg-stone-50">
                        <div className="space-y-2">
                          <div className="text-xs text-stone-500">
                            ספקים שיתווספו אוטומטית בכל פעם שהמוצר הזה יתווסף לאירוע (אפשר עדיין לערוך/להסיר ידנית בכל אירוע).
                          </div>
                          {(defaultsByProduct[p.id] || []).length === 0 && addingDefaultFor !== p.id && (
                            <div className="text-xs text-stone-400">אין ספקים דיפולטיביים</div>
                          )}
                          {(defaultsByProduct[p.id] || []).map((d) => (
                            <div key={d.id} className="flex items-center justify-between text-xs text-stone-600 bg-white rounded px-3 py-2">
                              <span>
                                {d.supplier_name} — {d.quantity} × ₪{d.my_cost}
                                {d.notes ? ` (${d.notes})` : ""}
                              </span>
                              <button
                                onClick={() => deleteDefault(p.id, d.id)}
                                className="text-red-400 hover:text-red-600"
                              >
                                מחק
                              </button>
                            </div>
                          ))}

                          {addingDefaultFor === p.id ? (
                            <div className="flex flex-wrap items-end gap-2 pt-1">
                              <div>
                                <label className="label">ספק</label>
                                <select
                                  className="input"
                                  value={defaultForm.supplier_id}
                                  onChange={(e) => setDefaultForm((f) => ({ ...f, supplier_id: e.target.value }))}
                                >
                                  <option value="">בחר ספק...</option>
                                  {suppliers.map((s) => (
                                    <option key={s.id} value={s.id}>{s.name}</option>
                                  ))}
                                </select>
                              </div>
                              <div>
                                <label className="label">כמות</label>
                                <input
                                  className="input w-20"
                                  type="number"
                                  value={defaultForm.quantity}
                                  onChange={(e) => setDefaultForm((f) => ({ ...f, quantity: e.target.value }))}
                                />
                              </div>
                              <div>
                                <label className="label">עלות ליחידה (₪)</label>
                                <input
                                  className="input w-24"
                                  type="number"
                                  value={defaultForm.my_cost}
                                  onChange={(e) => setDefaultForm((f) => ({ ...f, my_cost: e.target.value }))}
                                />
                              </div>
                              <div>
                                <label className="label">הערה</label>
                                <input
                                  className="input"
                                  value={defaultForm.notes}
                                  onChange={(e) => setDefaultForm((f) => ({ ...f, notes: e.target.value }))}
                                />
                              </div>
                              <button onClick={() => addDefault(p.id)} className="btn-primary text-xs">הוסף</button>
                              <button onClick={() => setAddingDefaultFor(null)} className="btn-secondary text-xs">ביטול</button>
                            </div>
                          ) : (
                            <button onClick={() => openAddDefault(p.id)} className="text-xs text-brand-500 hover:underline">
                              + הוסף ספק דיפולטיבי
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
