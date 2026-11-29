"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PAYMENT_METHODS } from "@/lib/constants";
import DatePicker from "@/components/ui/DatePicker";
import TimePicker from "@/components/ui/TimePicker";

const STATUS_OPTIONS = [
  "ממתין",
  "מושהה",
  "נשלחה הזמנה",
  "הזמנה אושרה",
  'נשלחו פרטים לנהח"ש',
  "האירוע התקיים",
];

export default function TourForm({ initial = {}, isEdit = false }) {
  const router = useRouter();
  const [form, setForm] = useState({
    client_name: "",
    client_id: "",
    contact_name: "",
    contact_phone: "",
    contact_email: "",
    participants_desc: "",
    num_participants: "",
    event_type: "",
    notes: "",
    date: "",
    time: "",
    location: "",
    payment_method: "",
    content_amount: "",
    status: "ממתין",
    closed_by_office: "false",
    ...initial,
  });
  // Manual fallback for an event with no matching product (e.g. a one-off
  // that isn't worth saving as a reusable Product). Seeded straight from
  // whatever event_type this tour already had — see the "no eventGroup"
  // branch below for how this and content_amount get used.
  const [customEventType, setCustomEventType] = useState(initial.event_type || "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // The event itself IS a product (category "תוכן", e.g. "מופע נודד") — so
  // there's no separate managed list for "event types" anymore. Picking the
  // event below creates/updates the one "תוכן" entry in tourProducts; its
  // name becomes event_type and its price becomes the base amount.
  const [allProducts, setAllProducts] = useState([]);
  const contentProducts = allProducts.filter((p) => p.category === "תוכן");
  useEffect(() => {
    fetch("/api/products")
      .then((r) => r.json())
      .then((data) => setAllProducts(Array.isArray(data) ? data : []));
  }, []);

  // Client autocomplete
  const [clientSearch, setClientSearch] = useState(initial.client_name || "");
  const [clientResults, setClientResults] = useState([]);
  const [showDropdown, setShowDropdown] = useState(false);

  // Suppliers are always pure internal cost — never billed to the client.
  // Anything the client pays for is a Product (below); suppliers only
  // record what you actually pay out, whether added manually or cloned
  // automatically from a product's defaults.
  const [allSuppliers, setAllSuppliers] = useState([]);
  const [tourSuppliers, setTourSuppliers] = useState([]);
  const [addingSupplier, setAddingSupplier] = useState(false);
  const [supForm, setSupForm] = useState({
    supplier_id: "",
    quantity: "",
    my_cost: "",
    notes: "",
  });
  const [editingSupplierIdx, setEditingSupplierIdx] = useState(null);
  const [editSupForm, setEditSupForm] = useState({ quantity: "", my_cost: "", notes: "" });
  const [editingGroupId, setEditingGroupId] = useState(null);
  const [editGroupForm, setEditGroupForm] = useState({ quantity: "", client_price: "" });

  // Products — each is purely a client-facing billing line (e.g. "קפה
  // ומאפה", or the event itself). Staged locally (not POSTed yet) since
  // the tour may not exist until submit. The one group with category
  // "תוכן" (if any) is the event.
  const [tourProducts, setTourProducts] = useState([]);
  const [addingProduct, setAddingProduct] = useState(false);
  const [productForm, setProductForm] = useState({ product_id: "", quantity: "1" });

  useEffect(() => {
    fetch("/api/suppliers")
      .then((r) => r.json())
      .then((data) => {
        setAllSuppliers(Array.isArray(data) ? data : []);
      });
    // Load existing expenses if editing. A billing-line expense
    // (add_to_total === "true" and tied to a product_id) becomes a
    // product group; every other expense — general or tied to a product —
    // is a real supplier cost, shown in the one flat supplier list. A tour
    // saved before this change has no such billing line at all — it just
    // falls through to the manual event_type/content_amount fallback
    // below, unaffected.
    if (isEdit && initial.id) {
      fetch(`/api/expenses?tour_id=${initial.id}`)
        .then((r) => r.json())
        .then((data) => {
          if (!Array.isArray(data)) return;
          const billingLines = data.filter((e) => e.add_to_total === "true" && e.product_id);
          const productNameByGroup = {};
          billingLines.forEach((e) => {
            productNameByGroup[e.product_id] = e.supplier_name || e.role || "מוצר";
          });
          setTourProducts(
            billingLines.map((e) => ({
              groupId: e.product_id,
              product_id: "",
              product_name: e.supplier_name || e.role || "מוצר",
              category: e.category || "תוספת",
              quantity: e.quantity || "1",
              client_price: e.client_cost || "0",
              description: e.notes || "",
            })),
          );
          // Any older row that was billed separately (add_to_total=true,
          // no product_id) is still a real cost — just drop its old
          // client-billing values; suppliers no longer carry those.
          const costExpenses = data.filter((e) => !(e.add_to_total === "true" && e.product_id));
          setTourSuppliers(
            costExpenses.map((e) => ({
              id: e.id,
              supplier_id: e.supplier_id,
              supplier_name: e.supplier_name,
              role: e.role || "",
              type: e.type || "",
              quantity: e.quantity || "1",
              my_cost: e.my_cost || e.amount || "",
              notes: e.notes || "",
              product_id: e.product_id || "",
              product_name: e.product_id ? productNameByGroup[e.product_id] || "" : "",
            })),
          );
        });
    }
  }, []);

  // Client search
  useEffect(() => {
    if (!clientSearch || clientSearch.length < 2) {
      setClientResults([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/clients?search=${encodeURIComponent(clientSearch)}`)
        .then((r) => r.json())
        .then((data) =>
          setClientResults(Array.isArray(data) ? data.slice(0, 8) : []),
        );
    }, 200);
    return () => clearTimeout(timer);
  }, [clientSearch]);

  const selectClient = (c) => {
    setForm((f) => ({
      ...f,
      client_name: c.name,
      client_id: c.client_id || "",
      contact_name: c.contact_name || "",
      contact_phone: c.contact_phone || "",
      contact_email: c.contact_email || "",
      participants_desc: c.participants_desc || "",
      payment_method: c.payment_method || "",
    }));
    setClientSearch(c.name);
    setShowDropdown(false);
    setClientResults([]);
  };

  const set = (field) => (e) =>
    setForm((f) => ({ ...f, [field]: e.target.value }));

  // A product's default suppliers (e.g. היבא's usual 2 musicians) — cloned
  // straight into the one flat supplier list the moment the product is
  // added, tagged with which product brought them in. Still fully
  // editable/removable per tour afterward, same as any other supplier row.
  const fetchProductDefaults = async (productId) => {
    try {
      const res = await fetch(`/api/products/${productId}/defaults`);
      const data = await res.json();
      if (!Array.isArray(data)) return [];
      return data.map((d) => {
        const sup = allSuppliers.find((s) => s.id === d.supplier_id);
        return {
          supplier_id: d.supplier_id,
          supplier_name: d.supplier_name,
          role: sup?.role || "",
          type: sup?.type || "",
          quantity: d.quantity || "1",
          my_cost: d.my_cost || "0",
          notes: d.notes || "",
        };
      });
    } catch {
      return [];
    }
  };

  const eventGroup = tourProducts.find((g) => g.category === "תוכן");
  const addonGroups = tourProducts.filter((g) => g.groupId !== eventGroup?.groupId);

  const addonsAmount = addonGroups.reduce(
    (sum, g) => sum + parseFloat(g.quantity || 1) * parseFloat(g.client_price || 0),
    0,
  );
  // The event's amount comes from its product's price once one is picked;
  // otherwise it's the manual fallback amount typed under "אחר". Suppliers
  // never contribute here — they're pure internal cost, never billed.
  const eventAmount = eventGroup
    ? parseFloat(eventGroup.quantity || 1) * parseFloat(eventGroup.client_price || 0)
    : parseFloat(form.content_amount || 0);
  const totalAmount = eventAmount + addonsAmount;

  // Event selection — picking a product here creates/updates the single
  // "תוכן" group in tourProducts; picking "אחר" clears it and falls back to
  // the manual name + amount inputs. A brand-new pick also clones the
  // product's default suppliers into the flat supplier list below.
  const selectEventProduct = async (productId) => {
    const product = contentProducts.find((p) => p.id === productId);
    if (!product) return;
    const existing = tourProducts.find((g) => g.category === "תוכן");
    const groupId =
      existing?.groupId || `prod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setTourProducts((prev) => [
      ...prev.filter((g) => g.category !== "תוכן"),
      {
        groupId,
        product_id: product.id,
        product_name: product.name,
        category: "תוכן",
        quantity: existing?.quantity || "1",
        client_price: product.client_price || "0",
        description: product.description || "",
      },
    ]);
    setForm((f) => ({ ...f, event_type: product.name }));
    if (!existing) {
      const defaults = await fetchProductDefaults(product.id);
      if (defaults.length > 0) {
        setTourSuppliers((prev) => [
          ...prev,
          ...defaults.map((d) => ({ ...d, product_id: groupId, product_name: product.name })),
        ]);
      }
    }
  };

  const selectEventOther = () => {
    setTourProducts((prev) => prev.filter((g) => g.category !== "תוכן"));
  };

  const handleEventSelectChange = (e) => {
    const val = e.target.value;
    if (val === "אחר") selectEventOther();
    else selectEventProduct(val);
  };

  const openProductForm = () => {
    setProductForm({ product_id: "", quantity: form.num_participants || "1" });
    setAddingProduct(true);
  };

  const addonProducts = allProducts.filter((p) => p.category !== "תוכן");

  const addProductToTour = async () => {
    const product = allProducts.find((p) => p.id === productForm.product_id);
    if (!product) return;
    const groupId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setTourProducts((prev) => [
      ...prev,
      {
        groupId,
        product_id: product.id,
        product_name: product.name,
        category: product.category || "תוספת",
        quantity: productForm.quantity || "1",
        client_price: product.client_price || "0",
        description: product.description || "",
      },
    ]);
    const defaults = await fetchProductDefaults(product.id);
    if (defaults.length > 0) {
      setTourSuppliers((prev) => [
        ...prev,
        ...defaults.map((d) => ({ ...d, product_id: groupId, product_name: product.name })),
      ]);
    }
    setProductForm({ product_id: "", quantity: "1" });
    setAddingProduct(false);
  };

  const removeProductGroup = (groupId) =>
    setTourProducts((prev) => prev.filter((g) => g.groupId !== groupId));

  const openEditGroup = (g) => {
    setEditingGroupId(g.groupId);
    setEditGroupForm({ quantity: g.quantity, client_price: g.client_price });
  };

  const saveEditGroup = (groupId) => {
    setTourProducts((prev) =>
      prev.map((g) =>
        g.groupId === groupId
          ? {
              ...g,
              quantity: editGroupForm.quantity || "1",
              client_price: editGroupForm.client_price || "0",
            }
          : g,
      ),
    );
    setEditingGroupId(null);
  };

  const addSupplier = () => {
    const sup = allSuppliers.find((s) => s.id === supForm.supplier_id);
    if (!sup) return;
    setTourSuppliers((prev) => [
      ...prev,
      {
        supplier_id: sup.id,
        supplier_name: sup.name,
        role: sup.role || "",
        type: sup.type || "תוכן",
        quantity: supForm.quantity || form.num_participants || "1",
        my_cost: supForm.my_cost || sup.my_rate || sup.default_rate || "",
        notes: supForm.notes,
        product_id: "",
        product_name: "",
      },
    ]);
    setSupForm({ supplier_id: "", quantity: "", my_cost: "", notes: "" });
    setAddingSupplier(false);
  };

  const removeSupplier = (idx) =>
    setTourSuppliers((prev) => prev.filter((_, i) => i !== idx));

  const openEditSupplier = (idx, s) => {
    setEditingSupplierIdx(idx);
    setEditSupForm({ quantity: s.quantity, my_cost: s.my_cost, notes: s.notes });
  };

  const saveEditSupplier = (idx) => {
    setTourSuppliers((prev) =>
      prev.map((row, i) =>
        i === idx
          ? {
              ...row,
              quantity: editSupForm.quantity || "1",
              my_cost: editSupForm.my_cost || "0",
              notes: editSupForm.notes,
            }
          : row,
      ),
    );
    setEditingSupplierIdx(null);
  };

  // Shared card renderer for a product's billing line (the event, or any
  // add-on) — just name/qty/price/remove. Its real suppliers live in the
  // one flat list below, not nested here.
  const renderGroupCard = (g, removeLabel = "מחק מוצר") => {
    const editing = editingGroupId === g.groupId;
    return (
      <div key={g.groupId} className="px-4 py-3 flex items-center justify-between border border-stone-100 rounded-lg">
        <div className="flex items-end gap-2">
          <span className="font-medium text-stone-800">{g.product_name}</span>
          {editing ? (
            <div className="flex items-end gap-2">
              <div>
                <label className="label">כמות</label>
                <input
                  className="input w-16"
                  type="number"
                  value={editGroupForm.quantity}
                  onChange={(e) => setEditGroupForm((f) => ({ ...f, quantity: e.target.value }))}
                />
              </div>
              <div>
                <label className="label">מחיר ללקוח (₪)</label>
                <input
                  className="input w-24"
                  type="number"
                  value={editGroupForm.client_price}
                  onChange={(e) => setEditGroupForm((f) => ({ ...f, client_price: e.target.value }))}
                />
              </div>
            </div>
          ) : (
            <span className="text-stone-400 text-xs mr-2">
              {g.quantity} × ₪{g.client_price}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <span className="font-medium text-sm" style={{ color: "#2C4A7C" }}>
            ₪
            {(
              parseFloat(g.quantity || 1) * parseFloat(g.client_price || 0)
            ).toLocaleString("he-IL")}
          </span>
          {editing ? (
            <>
              <button
                type="button"
                onClick={() => saveEditGroup(g.groupId)}
                className="text-xs text-green-600 hover:underline"
              >
                שמור
              </button>
              <button
                type="button"
                onClick={() => setEditingGroupId(null)}
                className="text-xs text-stone-400 hover:underline"
              >
                ביטול
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openEditGroup(g)}
                className="text-stone-400 hover:text-stone-700 text-xs"
              >
                ערוך
              </button>
              <button
                type="button"
                onClick={() => removeProductGroup(g.groupId)}
                className="text-red-400 hover:text-red-600 text-xs"
              >
                {removeLabel}
              </button>
            </>
          )}
        </div>
      </div>
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    try {
      // The event's own amount is seeded here only when it has no product
      // (the manual "אחר" fallback) — when a product was picked, its price
      // flows through the product-grouped expense POST below instead, same
      // as any add-on, so seeding it here too would double-count it.
      const baseForTour = eventGroup ? 0 : eventAmount;
      const tourData = {
        ...form,
        client_name: clientSearch || form.client_name,
        event_type: eventGroup ? eventGroup.product_name : customEventType,
        total_amount: String(baseForTour),
        content_amount: String(baseForTour),
      };

      const url = isEdit ? `/api/tours/${initial.id}` : "/api/tours";
      const method = isEdit ? "PUT" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(tourData),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "שגיאה");

      // Advisory only — the tour is already saved by this point, so this
      // just makes sure a double-booking doesn't go unnoticed, same as
      // asked: warn, don't block.
      if (Array.isArray(data.conflicts) && data.conflicts.length > 0) {
        const lines = data.conflicts
          .map((c) => `• ${c.client_name || "(ללא שם)"} — ${c.date} ${c.time} (${c.event_type || ""})`)
          .join("\n");
        alert(`⚠️ שים לב: יש התנגשות אפשרית עם סיור קיים:\n\n${lines}`);
      }

      // Save client
      if (!isEdit) {
        await fetch("/api/clients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: clientSearch || form.client_name,
            client_id: form.client_id,
            contact_name: form.contact_name,
            contact_phone: form.contact_phone,
            contact_email: form.contact_email,
            participants_desc: form.participants_desc,
            payment_method: form.payment_method,
          }),
        });
      }

      // Save suppliers/products as expenses
      if (isEdit) {
        // Delete existing expenses. Each DELETE adjusts total_amount based
        // on *that expense's own* old contribution, so this can leave
        // total_amount anywhere depending on what existed before — reset
        // it explicitly to the (possibly just-edited) base amount right
        // after, before re-adding everything below.
        const existingRes = await fetch(`/api/expenses?tour_id=${initial.id}`);
        const existing = await existingRes.json();
        for (const exp of Array.isArray(existing) ? existing : []) {
          await fetch(`/api/expenses/${exp.id}`, { method: "DELETE" });
        }
        await fetch(`/api/tours/${initial.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ total_amount: String(baseForTour) }),
        });
      }

      // Products: one billing-line expense each — just the client-facing
      // amount, no nested costs (those live in the flat supplier list
      // below and get POSTed there instead, tagged with the same groupId).
      for (const group of tourProducts) {
        await fetch("/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tour_id: data.id,
            supplier_id: "",
            supplier_name: group.product_name,
            role: group.product_name,
            category: group.category || "תוספת",
            quantity: group.quantity || "1",
            my_cost: "0",
            client_cost: group.client_price || "0",
            notes: group.description || "",
            add_to_total: "true",
            product_id: group.groupId,
          }),
        });
      }

      // Suppliers: always a pure internal cost — never billed to the
      // client, regardless of what an older row might have carried.
      for (const sup of tourSuppliers) {
        await fetch("/api/expenses", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            tour_id: data.id,
            supplier_id: sup.supplier_id,
            supplier_name: sup.supplier_name,
            role: sup.role || "",
            type: sup.type,
            quantity: sup.quantity,
            my_cost: sup.my_cost,
            client_cost: "0",
            amount: sup.my_cost,
            notes: sup.notes || "",
            category: "תוספת",
            add_to_total: "false",
            product_id: sup.product_id || "",
          }),
        });
      }

      router.push(`/tours/${data.id}`);
      router.refresh();
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {error && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-sm px-4 py-3 rounded-lg">
          {error}
        </div>
      )}

      {/* פרטי לקוח */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-stone-800 text-sm border-b border-stone-100 pb-3">
          פרטי לקוח
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2 relative">
            <label className="label">שם המזמין *</label>
            <input
              className="input"
              value={clientSearch}
              onChange={(e) => {
                setClientSearch(e.target.value);
                setForm((f) => ({ ...f, client_name: e.target.value }));
                setShowDropdown(true);
              }}
              onFocus={() => setShowDropdown(true)}
              onBlur={() => setTimeout(() => setShowDropdown(false), 200)}
              placeholder="הקלד לחיפוש לקוח קיים..."
              required
            />
            {showDropdown && clientResults.length > 0 && (
              <div className="absolute z-20 w-full bg-white border border-stone-200 rounded-lg shadow-lg mt-1 max-h-48 overflow-y-auto">
                {clientResults.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectClient(c)}
                    className="w-full text-right px-4 py-2.5 hover:bg-stone-50 text-sm border-b border-stone-50 last:border-0"
                  >
                    <div className="font-medium text-stone-800">{c.name}</div>
                    {c.contact_name && (
                      <div className="text-xs text-stone-400">
                        {c.contact_name} • {c.contact_phone}
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
          <div>
            <label className="label">ח.פ / מס׳ עמותה</label>
            <input
              className="input"
              value={form.client_id}
              onChange={set("client_id")}
            />
          </div>
          <div>
            <label className="label">שם איש קשר</label>
            <input
              className="input"
              value={form.contact_name}
              onChange={set("contact_name")}
            />
          </div>
          <div>
            <label className="label">טלפון</label>
            <input
              className="input"
              type="tel"
              value={form.contact_phone}
              onChange={set("contact_phone")}
            />
          </div>
          <div>
            <label className="label">מייל</label>
            <input
              className="input"
              type="email"
              value={form.contact_email}
              onChange={set("contact_email")}
            />
          </div>
        </div>
      </div>

      {/* האירוע — מה קורה קודם, אז מתי/איפה/כמה */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-stone-800 text-sm border-b border-stone-100 pb-3">
          האירוע
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className="label">בחר אירוע</label>
            <select
              className="input"
              value={eventGroup ? eventGroup.product_id : "אחר"}
              onChange={handleEventSelectChange}
            >
              {contentProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (₪
                  {eventGroup && eventGroup.product_id === p.id
                    ? eventGroup.client_price || 0
                    : p.client_price || 0}
                  {eventGroup && eventGroup.product_id === p.id && eventGroup.client_price !== p.client_price
                    ? " — מחיר מותאם לאירוע זה"
                    : ""}
                  )
                </option>
              ))}
              <option value="אחר">אחר</option>
            </select>
            {!eventGroup && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-2">
                <input
                  className="input"
                  value={customEventType}
                  onChange={(e) => setCustomEventType(e.target.value)}
                  placeholder="פרט את האירוע..."
                />
                <input
                  className="input"
                  type="number"
                  value={form.content_amount}
                  onChange={set("content_amount")}
                  placeholder="סכום עבור האירוע (₪)"
                />
              </div>
            )}
            {eventGroup && <div className="mt-2">{renderGroupCard(eventGroup, "הסר אירוע")}</div>}
          </div>
          <div>
            <label className="label">מיקום</label>
            <input
              className="input"
              value={form.location}
              onChange={set("location")}
            />
          </div>
          <div>
            <label className="label">תאריך</label>
            <DatePicker
              value={form.date}
              onChange={(d) => setForm((f) => ({ ...f, date: d }))}
            />
          </div>
          <div>
            <label className="label">שעה</label>
            <TimePicker
              value={form.time}
              onChange={(t) => setForm((f) => ({ ...f, time: t }))}
            />
          </div>
          <div>
            <label className="label">מספר משתתפים</label>
            <input
              className="input"
              type="number"
              value={form.num_participants}
              onChange={set("num_participants")}
            />
          </div>
          <div>
            <label className="label">תיאור המשתתפים</label>
            <input
              className="input"
              value={form.participants_desc}
              onChange={set("participants_desc")}
            />
          </div>
          <div className="md:col-span-2">
            <label className="label">הערות</label>
            <textarea
              className="input"
              rows={3}
              value={form.notes}
              onChange={set("notes")}
            />
          </div>
        </div>
      </div>

      {/* תוספות — מוצרים נוספים מעבר לאירוע עצמו (קפה ומאפה, טעימות וכו') */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-stone-800 text-sm border-b border-stone-100 pb-3 flex items-center justify-between">
          תוספות
          <button
            type="button"
            onClick={() => (addingProduct ? setAddingProduct(false) : openProductForm())}
            className="btn-secondary text-xs"
          >
            + הוסף מוצר
          </button>
        </h2>

        {addingProduct && (
          <div className="bg-stone-50 rounded-lg p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="label">מוצר</label>
                <select
                  className="input"
                  value={productForm.product_id}
                  onChange={(e) => setProductForm((f) => ({ ...f, product_id: e.target.value }))}
                >
                  <option value="">בחר מוצר...</option>
                  {addonProducts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} (₪{p.client_price || 0})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="label">כמות</label>
                <input
                  className="input"
                  type="number"
                  min="1"
                  value={productForm.quantity}
                  onChange={(e) => setProductForm((f) => ({ ...f, quantity: e.target.value }))}
                />
              </div>
            </div>
            {addonProducts.length === 0 && (
              <p className="text-xs text-amber-700">
                אין מוצרים מוגדרים —{" "}
                <a href="/products" target="_blank" className="underline">
                  הוסף מוצר
                </a>{" "}
                קודם.
              </p>
            )}
            <div className="flex gap-2">
              <button type="button" onClick={addProductToTour} className="btn-primary text-xs">
                הוסף
              </button>
              <button type="button" onClick={() => setAddingProduct(false)} className="btn-secondary text-xs">
                ביטול
              </button>
            </div>
          </div>
        )}

        {addonGroups.length === 0 && !addingProduct ? (
          <div className="text-center text-stone-400 text-sm py-4">אין תוספות</div>
        ) : (
          <div className="space-y-2">{addonGroups.map((g) => renderGroupCard(g))}</div>
        )}
      </div>

      {/* ספקים — עלות אמיתית בלבד, לעולם לא מחויב ללקוח */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-stone-800 text-sm border-b border-stone-100 pb-3 flex items-center justify-between">
          ספקים
          <button
            type="button"
            onClick={() => setAddingSupplier(!addingSupplier)}
            className="btn-secondary text-xs"
          >
            + הוסף ספק
          </button>
        </h2>

        <div className="space-y-3">
          {addingSupplier && (
            <div className="bg-stone-50 rounded-lg p-4 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                <div className="sm:col-span-2">
                  <label className="label">ספק</label>
                  <select
                    className="input"
                    value={supForm.supplier_id}
                    onChange={(e) => {
                      const sup = allSuppliers.find(
                        (s) => s.id === e.target.value,
                      );
                      setSupForm((f) => ({
                        ...f,
                        supplier_id: e.target.value,
                        my_cost: sup
                          ? sup.my_rate || sup.default_rate || ""
                          : "",
                        quantity:
                          sup && sup.type === "ספק חיצוני"
                            ? form.num_participants || "1"
                            : "1",
                      }));
                    }}
                  >
                    <option value="">בחר ספק...</option>
                    {allSuppliers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.type || "תוכן"})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label">כמות</label>
                  <input
                    className="input"
                    type="number"
                    min="1"
                    value={supForm.quantity}
                    onChange={(e) =>
                      setSupForm((f) => ({ ...f, quantity: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="label">עלות לי (₪)</label>
                  <input
                    className="input"
                    type="number"
                    value={supForm.my_cost}
                    onChange={(e) =>
                      setSupForm((f) => ({ ...f, my_cost: e.target.value }))
                    }
                  />
                </div>
                <div>
                  <label className="label">הערה</label>
                  <input
                    className="input"
                    value={supForm.notes}
                    onChange={(e) =>
                      setSupForm((f) => ({ ...f, notes: e.target.value }))
                    }
                  />
                </div>
              </div>
              {supForm.supplier_id && parseFloat(supForm.my_cost) > 0 && (
                <div className="text-xs text-stone-500 px-1">
                  סה"כ לי: ₪
                  {(
                    parseFloat(supForm.quantity || 1) * parseFloat(supForm.my_cost || 0)
                  ).toLocaleString("he-IL")}
                </div>
              )}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={addSupplier}
                  className="btn-primary text-xs"
                >
                  הוסף
                </button>
                <button
                  type="button"
                  onClick={() => setAddingSupplier(false)}
                  className="btn-secondary text-xs"
                >
                  ביטול
                </button>
              </div>
            </div>
          )}

          {tourSuppliers.length > 0 && (
            <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr
                  style={{ background: "#F5F0E8" }}
                  className="border-b border-stone-100"
                >
                  <th className="text-right px-3 py-2 text-xs font-medium text-stone-500">
                    ספק
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-medium text-stone-500">
                    כמות
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-medium text-stone-500">
                    עלות לי
                  </th>
                  <th className="text-right px-3 py-2 text-xs font-medium text-stone-500">
                    סה"כ
                  </th>
                  <th className="px-3 py-2"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-50">
                {tourSuppliers.map((s, idx) => {
                  const qty = parseFloat(s.quantity || 1);
                  const myCost = parseFloat(s.my_cost || 0);
                  const editing = editingSupplierIdx === idx;
                  return (
                    <tr key={idx} className="hover:bg-stone-50">
                      <td className="px-3 py-2 font-medium text-stone-800">
                        {s.supplier_name}
                        {s.product_name && (
                          <span className="text-xs font-normal text-stone-400 mr-1">
                            (מ: {s.product_name})
                          </span>
                        )}
                        {editing ? (
                          <input
                            className="input mt-1"
                            value={editSupForm.notes}
                            onChange={(e) =>
                              setEditSupForm((f) => ({ ...f, notes: e.target.value }))
                            }
                            placeholder="הערה"
                          />
                        ) : (
                          s.notes && (
                            <div className="text-xs font-normal text-stone-400 mt-0.5">
                              {s.notes}
                            </div>
                          )
                        )}
                      </td>
                      <td className="px-3 py-2 text-stone-600">
                        {editing ? (
                          <input
                            className="input w-16"
                            type="number"
                            value={editSupForm.quantity}
                            onChange={(e) =>
                              setEditSupForm((f) => ({ ...f, quantity: e.target.value }))
                            }
                          />
                        ) : (
                          qty
                        )}
                      </td>
                      <td className="px-3 py-2 text-stone-600">
                        {editing ? (
                          <input
                            className="input w-20"
                            type="number"
                            value={editSupForm.my_cost}
                            onChange={(e) =>
                              setEditSupForm((f) => ({ ...f, my_cost: e.target.value }))
                            }
                          />
                        ) : (
                          `₪${myCost.toLocaleString("he-IL")}`
                        )}
                      </td>
                      <td className="px-3 py-2 font-medium text-stone-800">
                        ₪{(qty * myCost).toLocaleString("he-IL")}
                      </td>
                      <td className="px-3 py-2">
                        {editing ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => saveEditSupplier(idx)}
                              className="text-xs text-green-600 hover:underline"
                            >
                              שמור
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingSupplierIdx(null)}
                              className="text-xs text-stone-400 hover:underline"
                            >
                              ביטול
                            </button>
                          </div>
                        ) : (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => openEditSupplier(idx, s)}
                              className="text-stone-400 hover:text-stone-700 text-xs"
                            >
                              ערוך
                            </button>
                            <button
                              type="button"
                              onClick={() => removeSupplier(idx)}
                              className="text-red-400 hover:text-red-600 text-xs"
                            >
                              מחק
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          )}
        </div>
      </div>

      {/* תשלום וסטטוס */}
      <div className="card p-6 space-y-4">
        <h2 className="font-semibold text-stone-800 text-sm border-b border-stone-100 pb-3">
          תשלום וסטטוס
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="label">אופן תשלום</label>
            <select
              className="input"
              value={form.payment_method}
              onChange={set("payment_method")}
            >
              <option value="">בחר...</option>
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label">סטטוס</label>
            <select
              className="input"
              value={form.status}
              onChange={set("status")}
            >
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm text-stone-600">
          <input
            type="checkbox"
            checked={form.closed_by_office === "true"}
            onChange={(e) =>
              setForm((f) => ({
                ...f,
                closed_by_office: e.target.checked ? "true" : "false",
              }))
            }
          />
          נסגר על ידי רוח צפת - לא לשלוח להנח״ש
        </label>

        {/* Summary */}
        <div
          className="rounded-lg p-4 space-y-2 text-sm"
          style={{ background: "#eef3fa" }}
        >
          <div className="flex justify-between">
            <span className="text-stone-500">{eventGroup ? eventGroup.product_name : "אירוע"}</span>
            <span className="font-medium">
              ₪{eventAmount.toLocaleString("he-IL")}
            </span>
          </div>
          {addonGroups.map((g) => (
            <div key={g.groupId} className="flex justify-between">
              <span className="text-stone-500">{g.product_name}</span>
              <span>
                ₪
                {(
                  parseFloat(g.quantity || 1) * parseFloat(g.client_price || 0)
                ).toLocaleString("he-IL")}
              </span>
            </div>
          ))}
          <div
            className="border-t border-stone-200 pt-2 flex justify-between font-bold"
            style={{ color: "#2C4A7C" }}
          >
            <span>סה"כ ללקוח</span>
            <span>₪{totalAmount.toLocaleString("he-IL")}</span>
          </div>
        </div>
      </div>

      <div className="flex gap-3 justify-end">
        <button
          type="button"
          onClick={() => router.back()}
          className="btn-secondary"
        >
          ביטול
        </button>
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? "שומר..." : isEdit ? "עדכן אירוע" : "צור אירוע"}
        </button>
      </div>
    </form>
  );
}
