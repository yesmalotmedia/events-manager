"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import SendDocumentModal from "@/components/ui/SendDocumentModal";
import SendGroupDocumentModal from "@/components/ui/SendGroupDocumentModal";
import ConfirmModal from "@/components/ui/ConfirmModal";

const STATUSES = [
  "ממתין",
  "מושהה",
  "נשלחה הזמנה",
  "הזמנה אושרה",
  'נשלחו פרטים לנהח"ש',
  "האירוע התקיים",
];

const statusBadge = (s) => {
  if (s === "הזמנה אושרה") return <span className="badge-green">{s}</span>;
  if (s === "מושהה") return <span className="badge-red">{s}</span>;
  if (s === "נשלחה הזמנה") return <span className="badge-blue">{s}</span>;
  if (s === 'נשלחו פרטים לנהח"ש' || s === "האירוע התקיים")
    return <span className="badge-gold">{s}</span>;
  return <span className="badge-yellow">{s || "ממתין"}</span>;
};

const EMPTY_EXPENSE = {
  supplier_id: "",
  supplier_name: "",
  role: "",
  type: "",
  quantity: "",
  my_cost: "",
  notes: "",
};

export default function TourDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { data: session } = useSession();
  const isViewer = session?.user?.role === "viewer";
  const [tour, setTour] = useState(null);
  const [signedDocs, setSignedDocs] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showSendModal, setShowSendModal] = useState(false);
  const [showGroupSendModal, setShowGroupSendModal] = useState(false);
  const [showAccountingModal, setShowAccountingModal] = useState(false);
  const [showEventOccurredModal, setShowEventOccurredModal] = useState(false);
  const [eventOccurredLoading, setEventOccurredLoading] = useState(false);
  const [unmarkLoading, setUnmarkLoading] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [accountingLoading, setAccountingLoading] = useState(false);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [successMsg, setSuccessMsg] = useState("");
  const [addingExpense, setAddingExpense] = useState(false);
  const [expenseForm, setExpenseForm] = useState(EMPTY_EXPENSE);
  const [editingExpenseId, setEditingExpenseId] = useState(null);
  const [editExpenseForm, setEditExpenseForm] = useState({ quantity: "", my_cost: "", notes: "" });
  const [products, setProducts] = useState([]);
  const [addingProduct, setAddingProduct] = useState(false);
  const [productForm, setProductForm] = useState({ product_id: "", quantity: "" });
  const [editingProductId, setEditingProductId] = useState(null);
  const [editProductForm, setEditProductForm] = useState({ quantity: "", client_cost: "" });

  // Splitting the payment request ("שליחה לנהח"ש") across several paying
  // bodies for one event — see src/app/api/tours/[id]/payment-requests.
  const [paymentRequests, setPaymentRequests] = useState([]);
  const [showAddPayer, setShowAddPayer] = useState(false);
  const [payerForm, setPayerForm] = useState({
    client_name: "",
    client_id: "",
    contact_name: "",
    contact_phone: "",
    contact_email: "",
    amount: "",
  });
  const [payerClientSearch, setPayerClientSearch] = useState("");
  const [payerClientResults, setPayerClientResults] = useState([]);
  const [addingPayer, setAddingPayer] = useState(false);
  const [editingPayerId, setEditingPayerId] = useState(null);
  const [editPayerAmount, setEditPayerAmount] = useState("");

  const load = () => {
    Promise.all([
      fetch(`/api/tours/${id}`).then((r) => r.json()),
      fetch("/api/suppliers").then((r) => r.json()),
      fetch("/api/products").then((r) => r.json()),
      fetch(`/api/tours/${id}/payment-requests`).then((r) => r.json()),
    ]).then(([tourData, suppliersData, productsData, paymentRequestsData]) => {
      setTour(tourData);
      setSignedDocs(Array.isArray(tourData.signedDocs) ? tourData.signedDocs : []);
      setExpenses(tourData.expenses || []);
      setSuppliers(Array.isArray(suppliersData) ? suppliersData : []);
      setProducts(Array.isArray(productsData) ? productsData : []);
      setPaymentRequests(Array.isArray(paymentRequestsData) ? paymentRequestsData : []);
      setLoading(false);
    });
  };

  useEffect(() => {
    if (payerClientSearch.trim().length < 2) {
      setPayerClientResults([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/clients?search=${encodeURIComponent(payerClientSearch)}`)
        .then((r) => r.json())
        .then((data) => setPayerClientResults(Array.isArray(data) ? data.slice(0, 8) : []));
    }, 200);
    return () => clearTimeout(timer);
  }, [payerClientSearch]);

  const selectPayerClient = (c) => {
    setPayerForm((f) => ({
      ...f,
      client_name: c.name,
      client_id: c.client_id || "",
      contact_name: c.contact_name || "",
      contact_phone: c.contact_phone || "",
      contact_email: c.contact_email || "",
    }));
    setPayerClientSearch(c.name);
    setPayerClientResults([]);
  };

  const addPayer = async () => {
    if (!payerForm.client_name || !payerForm.amount) return;
    setAddingPayer(true);
    try {
      const res = await fetch(`/api/tours/${id}/payment-requests`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payerForm),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setPayerForm({
        client_name: "",
        client_id: "",
        contact_name: "",
        contact_phone: "",
        contact_email: "",
        amount: "",
      });
      setPayerClientSearch("");
      setShowAddPayer(false);
      load();
    } catch (e) {
      alert("שגיאה: " + e.message);
    } finally {
      setAddingPayer(false);
    }
  };

  // Opening the split for the first time pre-fills row 1 with the event's
  // existing orderer + its current total_amount, so nothing is lost —
  // the user then adjusts amounts and adds more rows per
  // recalcTourFromPayers in src/lib/netCalc.js.
  const openAddPayer = () => {
    if (paymentRequests.length === 0) {
      setPayerForm({
        client_name: tour.client_name || "",
        client_id: tour.client_id || "",
        contact_name: tour.contact_name || "",
        contact_phone: tour.contact_phone || "",
        contact_email: tour.contact_email || "",
        amount: tour.total_amount || "",
      });
      setPayerClientSearch(tour.client_name || "");
    } else {
      setPayerForm({
        client_name: "",
        client_id: "",
        contact_name: "",
        contact_phone: "",
        contact_email: "",
        amount: "",
      });
      setPayerClientSearch("");
    }
    setShowAddPayer(true);
  };

  const removePayer = async (requestId) => {
    await fetch(`/api/tours/${id}/payment-requests/${requestId}`, { method: "DELETE" });
    load();
  };

  const openEditPayer = (pr) => {
    setEditingPayerId(pr.id);
    setEditPayerAmount(pr.amount);
  };

  const saveEditPayer = async (requestId) => {
    await fetch(`/api/tours/${id}/payment-requests/${requestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ amount: editPayerAmount }),
    });
    setEditingPayerId(null);
    load();
  };


  useEffect(() => {
    load();
  }, [id]);

  // When opening expense form — set default quantity to num_participants
  const openExpenseForm = () => {
    setExpenseForm({
      ...EMPTY_EXPENSE,
      quantity: tour?.num_participants || "1",
    });
    setAddingExpense(true);
  };

  // Suppliers are always pure internal cost — never billed to the client
  // (that's what Products are for). add_to_total is always "false" here.
  const addExpense = async (e) => {
    e.preventDefault();
    await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...expenseForm,
        client_cost: "0",
        add_to_total: "false",
        tour_id: id,
      }),
    });
    setAddingExpense(false);
    setExpenseForm(EMPTY_EXPENSE);
    load();
  };

  const deleteExpense = async (expId) => {
    await fetch(`/api/expenses/${expId}`, { method: "DELETE" });
    load();
  };

  // Deleting a product's billing line must also remove the real supplier
  // cost lines cloned alongside it (see addProduct) — otherwise they stay
  // behind as orphaned entries in "ספקים" with no visible product to
  // explain them.
  const deleteProduct = async (billingLine) => {
    const group = expenses.filter((e) => e.product_id === billingLine.product_id);
    for (const line of group) {
      await fetch(`/api/expenses/${line.id}`, { method: "DELETE" });
    }
    load();
  };

  const openEditExpense = (exp) => {
    setEditingExpenseId(exp.id);
    setEditExpenseForm({
      quantity: exp.quantity,
      my_cost: exp.my_cost,
      notes: exp.notes,
    });
  };

  const saveEditExpense = async (expId) => {
    await fetch(`/api/expenses/${expId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quantity: editExpenseForm.quantity || "1",
        my_cost: editExpenseForm.my_cost || "0",
        notes: editExpenseForm.notes,
      }),
    });
    setEditingExpenseId(null);
    load();
  };

  // Products: a product's billing line to the client (always shown, always
  // add_to_total) is just the client-facing amount — its real suppliers
  // live in the one flat supplier list below (tagged with which product
  // they came from), not nested here.
  const openProductForm = () => {
    setProductForm({ product_id: "", quantity: tour?.num_participants || "1" });
    setAddingProduct(true);
  };

  const addProduct = async (e) => {
    e.preventDefault();
    const product = products.find((p) => p.id === productForm.product_id);
    if (!product) return;
    const groupId = `prod-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tour_id: id,
        supplier_id: "",
        supplier_name: product.name,
        role: product.name,
        category: product.category || "תוספת",
        quantity: productForm.quantity || "1",
        my_cost: "0",
        client_cost: product.client_price || "0",
        notes: product.description || "",
        add_to_total: "true",
        product_id: groupId,
      }),
    });
    // Clone the product's default suppliers (e.g. היבא's usual 2 musicians)
    // straight into the flat supplier list below, tagged with this product
    // — still fully editable/removable per tour afterward.
    const defaultsRes = await fetch(`/api/products/${product.id}/defaults`);
    const defaults = await defaultsRes.json();
    // "טעימות" defaults (e.g. לחוח/קפה ומאפה) are a per-portion cost, so they
    // scale with how many portions were ordered on this tour — same as the
    // client-facing billing line above. "תוכן" defaults (e.g. a musician's
    // fee) are a flat cost regardless of audience size, so they're cloned
    // as-is.
    const perPortion = product.category === "טעימות";
    for (const def of Array.isArray(defaults) ? defaults : []) {
      const defQty = parseFloat(def.quantity || 1);
      const qty = perPortion
        ? defQty * (parseFloat(productForm.quantity) || 1)
        : defQty;
      await fetch("/api/expenses", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tour_id: id,
          supplier_id: def.supplier_id,
          supplier_name: def.supplier_name,
          quantity: String(qty),
          my_cost: def.my_cost || "0",
          client_cost: "0",
          notes: def.notes || "",
          add_to_total: "false",
          product_id: groupId,
        }),
      });
    }
    setAddingProduct(false);
    load();
  };

  const openEditProduct = (bl) => {
    setEditingProductId(bl.id);
    setEditProductForm({ quantity: bl.quantity, client_cost: bl.client_cost });
  };

  const saveEditProduct = async (billingLine) => {
    const newQty = parseFloat(editProductForm.quantity) || 1;
    await fetch(`/api/expenses/${billingLine.id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        quantity: editProductForm.quantity || "1",
        client_cost: editProductForm.client_cost || "0",
      }),
    });
    // Keep the per-portion cost lines (see addProduct) in sync with the
    // billing line's quantity — "טעימות" costs scale per portion, "תוכן"
    // costs (e.g. a musician's flat fee) don't, so they're left alone.
    if (billingLine.category === "טעימות") {
      const oldQty = parseFloat(billingLine.quantity) || 1;
      const ratio = newQty / oldQty;
      const costLines = expenses.filter(
        (e) => e.product_id === billingLine.product_id && e.id !== billingLine.id,
      );
      for (const line of costLines) {
        const scaledQty = (parseFloat(line.quantity) || 1) * ratio;
        await fetch(`/api/expenses/${line.id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ quantity: String(scaledQty) }),
        });
      }
    }
    setEditingProductId(null);
    load();
  };

  // One button, one action — "שלח לנהח"ש" always looks the same to the
  // user. Under the hood: a lone-payer event sends the one request it
  // always did; a split event sends every paying body's row in one go
  // (sequentially server-side — see sendAllPaymentRequests in
  // src/lib/paymentRequestSend.js).
  const sendToAccounting = async () => {
    setAccountingLoading(true);
    try {
      if (paymentRequests.length > 0) {
        const res = await fetch(`/api/tours/${id}/payment-requests/send-all`, {
          method: "POST",
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        setSuccessMsg("כל דרישות התשלום נשלחו בהצלחה");
      } else {
        const res = await fetch("/api/accounting", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tourId: id }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error);
        await fetch(`/api/tours/${id}`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            status: 'נשלחו פרטים לנהח"ש',
            sent_to_accounting: "true",
          }),
        });
        setSuccessMsg(`נשלח בהצלחה — מזהה: ${data.requestId}`);
      }
      load();
    } catch (e) {
      alert("שגיאה: " + e.message);
    } finally {
      setAccountingLoading(false);
      setShowAccountingModal(false);
    }
  };

  // For tours closed by רוח צפת's own office — they file the formal
  // payment request themselves (no PDF/sheet/email here, unlike "שלח
  // לנהח״ש"), but Miel is still owed this money, so it still adds the
  // credit transaction to his own ledger and keeps supplier debt tracking
  // correct. See /api/tours/[id]/mark-occurred.
  const markEventOccurred = async () => {
    setEventOccurredLoading(true);
    try {
      const res = await fetch(`/api/tours/${id}/mark-occurred`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      load();
    } catch (e) {
      alert("שגיאה: " + e.message);
    } finally {
      setEventOccurredLoading(false);
      setShowEventOccurredModal(false);
    }
  };

  const unmarkEventOccurred = async () => {
    if (!confirm('לבטל את הסימון "האירוע התקיים"? התנועה שנוספה לספרים תימחק.')) return;
    setUnmarkLoading(true);
    try {
      const res = await fetch(`/api/tours/${id}/unmark-occurred`, { method: "POST" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      load();
    } catch (e) {
      alert("שגיאה: " + e.message);
    } finally {
      setUnmarkLoading(false);
    }
  };

  const duplicateTour = async () => {
    setDuplicating(true);
    const res = await fetch(`/api/tours/${id}/duplicate`, { method: "POST" });
    const data = await res.json();
    if (res.ok) router.push(`/tours/${data.id}/edit`);
    setDuplicating(false);
  };

  const deleteTour = async () => {
    setDeleteLoading(true);
    await fetch(`/api/tours/${id}`, { method: "DELETE" });
    router.push("/tours");
  };

  if (loading)
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-stone-400 text-sm">טוען...</div>
      </div>
    );
  if (!tour || tour.error)
    return (
      <div className="text-center py-16">
        <div className="text-stone-400">האירוע לא נמצא</div>
        <Link
          href="/tours"
          className="text-brand-500 text-sm mt-2 inline-block"
        >
          חזרה לרשימה
        </Link>
      </div>
    );

  const totalAmount = parseFloat(tour.total_amount) || 0;
  const expensesTotal = parseFloat(tour.expenses_total) || 0;
  const commission = parseFloat(tour.commission) || 0;
  const netPayment = parseFloat(tour.net_payment) || 0;

  const canSendAccounting =
    tour.status === "הזמנה אושרה" || tour.status === "אושר";
  const alreadySentAccounting = tour.status === 'נשלחו פרטים לנהח"ש';
  const isOfficeClosed = tour.closed_by_office === "true";
  const eventOccurred = tour.event_occurred === "true";

  // Expense form calculations
  const fQty = parseFloat(expenseForm.quantity || 1);
  const fMy = parseFloat(expenseForm.my_cost || 0);
  const fTotalMy = fQty * fMy;

  // A product's billing line (add_to_total === "true" and tied to a
  // product_id) is shown in its own "מוצרים" card below. Every other
  // expense — general or a cost that came from a product's defaults — is
  // a real supplier cost, shown in the one flat "ספקים" table, tagged
  // with which product (if any) it came from.
  const billingLines = expenses.filter((e) => e.add_to_total === "true" && e.product_id);
  const productNameByGroup = {};
  billingLines.forEach((e) => {
    productNameByGroup[e.product_id] = e.supplier_name || e.role || "מוצר";
  });
  const ungroupedExpenses = expenses.filter(
    (e) => !(e.add_to_total === "true" && e.product_id),
  );

  return (
    <div className="space-y-6 max-w-4xl">
      {showSendModal && (
        <SendDocumentModal
          tour={tour}
          paymentRequests={paymentRequests}
          onClose={() => setShowSendModal(false)}
          onSent={() => {
            load();
          }}
        />
      )}

      {showGroupSendModal && (
        <SendGroupDocumentModal
          tour={tour}
          onClose={() => setShowGroupSendModal(false)}
          onSent={() => {
            load();
          }}
        />
      )}

      {showDeleteModal && (
        <ConfirmModal
          title="מחיקת אירוע"
          confirmLabel="מחק"
          confirmClass="btn-danger"
          loading={deleteLoading}
          onConfirm={deleteTour}
          onClose={() => setShowDeleteModal(false)}
        >
          <p className="text-stone-600 text-sm">
            האם למחוק את האירוע של <strong>{tour.client_name}</strong>?
          </p>
          <p className="text-red-500 text-xs mt-2">פעולה זו אינה הפיכה.</p>
        </ConfirmModal>
      )}

      {showAccountingModal && (
        <ConfirmModal
          title='שליחת פרטים לנהח"ש'
          confirmLabel="שלח"
          loading={accountingLoading}
          onConfirm={sendToAccounting}
          onClose={() => setShowAccountingModal(false)}
        >
          {paymentRequests.length > 0 ? (
            <>
              <p className="text-stone-600 text-sm mb-4">
                האירוע מפוצל — תישלח שורה נפרדת לנהח"ש לכל גוף משלם:
              </p>
              <div className="bg-stone-50 rounded-lg p-4 space-y-2 text-sm">
                {paymentRequests
                  .filter((pr) => pr.sent !== "true")
                  .map((pr) => (
                    <div key={pr.id} className="flex justify-between">
                      <span className="text-stone-500">{pr.client_name}</span>
                      <span className="font-medium text-stone-800">
                        ₪{parseFloat(pr.amount || 0).toLocaleString("he-IL")}
                      </span>
                    </div>
                  ))}
              </div>
            </>
          ) : (
            <>
              <p className="text-stone-600 text-sm mb-4">
                הפרטים הבאים יישלחו לטבלת הנהלת חשבונות:
              </p>
              <div className="bg-stone-50 rounded-lg p-4 space-y-2 text-sm">
                {[
                  ["שם לקוח", tour.client_name],
                  ["תאריך פעילות", tour.date],
                  ["תיאור", tour.event_type],
                  [
                    "סכום לתשלום",
                    tour.total_amount
                      ? `₪${parseFloat(tour.total_amount).toLocaleString("he-IL")}`
                      : "—",
                  ],
                  ["שם העובד", "מיאל"],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <span className="text-stone-500">{label}</span>
                    <span className="font-medium text-stone-800">
                      {value || "—"}
                    </span>
                  </div>
                ))}
              </div>
            </>
          )}
        </ConfirmModal>
      )}

      {showEventOccurredModal && (
        <ConfirmModal
          title="אישור שהאירוע התקיים"
          confirmLabel="אשר"
          loading={eventOccurredLoading}
          onConfirm={markEventOccurred}
          onClose={() => setShowEventOccurredModal(false)}
        >
          <p className="text-stone-600 text-sm">
            זה לא שולח דרישת תשלום רשמית לרוח צפת (הם מדווחים בעצמם) — אבל זה
            כן מוסיף את הסכום לחשבונאות שלך, וגם מאשר שהחוב לספקים נכון.
          </p>
        </ConfirmModal>
      )}

      {successMsg && (
        <div className="bg-green-50 border border-green-200 rounded-xl px-5 py-3 flex items-center justify-between">
          <div className="text-green-800 text-sm font-medium">{successMsg}</div>
          <button
            onClick={() => setSuccessMsg("")}
            className="text-green-600 text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {/* Header */}
      <div className="flex items-start justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <Link
            href="/tours"
            className="text-stone-400 hover:text-stone-600 text-sm"
          >
            ← חזרה
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-stone-900">
              {tour.client_name}
            </h1>
            <div className="flex items-center gap-2 mt-1">
              {statusBadge(tour.status || "ממתין")}
            </div>
          </div>
        </div>
        <div className="flex gap-2 flex-wrap">
          {!isViewer && (
            <button
              onClick={() => setShowSendModal(true)}
              className="btn-primary text-xs"
            >
              📄 שלח הזמנה
            </button>
          )}
          {!isViewer && (
            <button
              onClick={() => setShowGroupSendModal(true)}
              className="text-xs font-medium px-4 py-2 rounded-lg transition-colors"
              style={{ background: "white", color: "#2C4A7C", border: "1px solid #adc5e5" }}
              title="הזמנה אחת שמכסה כמה אירועים של אותו לקוח, בחתימה אחת"
            >
              🧾 הזמנה מרוכזת
            </button>
          )}
          {isOfficeClosed ? (
            <>
              <span className="badge-blue flex items-center text-xs px-3 py-2">
                🏢 נסגר ע״י רוח צפת
              </span>
              {eventOccurred ? (
                <>
                  <span className="badge-gold flex items-center text-xs px-3 py-2">
                    ✓ האירוע התקיים
                  </span>
                  {!isViewer && (
                    <button
                      onClick={unmarkEventOccurred}
                      disabled={unmarkLoading}
                      className="text-xs text-stone-500 underline px-1"
                      title="מבטל את הסימון ואת תנועת הזיכוי שנוספה"
                    >
                      {unmarkLoading ? "מבטל..." : "ביטול סימון"}
                    </button>
                  )}
                </>
              ) : (
                !isViewer && (
                  <button
                    onClick={() => setShowEventOccurredModal(true)}
                    disabled={!canSendAccounting}
                    className="text-xs font-medium px-4 py-2 rounded-lg transition-colors"
                    style={{
                      background: canSendAccounting ? "#B8860B" : "#E8DFD0",
                      color: canSendAccounting ? "white" : "#B8A48A",
                      cursor: canSendAccounting ? "pointer" : "not-allowed",
                    }}
                    title={canSendAccounting ? "" : "זמין רק לאחר אישור ההזמנה"}
                  >
                    ✓ האירוע התקיים
                  </button>
                )
              )}
            </>
          ) : (
            <>
              {!alreadySentAccounting && !isViewer && (
                <button
                  onClick={() => setShowAccountingModal(true)}
                  disabled={!canSendAccounting}
                  className="text-xs font-medium px-4 py-2 rounded-lg transition-colors"
                  style={{
                    background: canSendAccounting ? "#B8860B" : "#E8DFD0",
                    color: canSendAccounting ? "white" : "#B8A48A",
                    cursor: canSendAccounting ? "pointer" : "not-allowed",
                  }}
                  title={canSendAccounting ? "" : "זמין רק לאחר אישור ההזמנה"}
                >
                  📊 שלח לנהח"ש
                </button>
              )}
              {alreadySentAccounting && (
                <span className="badge-gold flex items-center text-xs px-3 py-2">
                  ✓ נשלח לנהח"ש{paymentRequests.length > 0 ? ` (${paymentRequests.length} גופים)` : ""}
                </span>
              )}
            </>
          )}
          {!isViewer && (
            <>
              <button
                onClick={duplicateTour}
                disabled={duplicating}
                className="btn-secondary text-xs"
              >
                {duplicating ? "משכפל..." : "שכפל"}
              </button>
              <Link href={`/tours/${id}/edit`} className="btn-secondary text-xs">
                עריכה
              </Link>
              <button
                onClick={() => setShowDeleteModal(true)}
                className="btn-danger text-xs"
              >
                מחיקה
              </button>
            </>
          )}
        </div>
      </div>

      {/* Status flow */}
      <div className="card p-4">
        <div className="flex items-center gap-2 overflow-x-auto">
          {STATUSES.map((s, idx) => {
            const current = (tour.status || "ממתין") === s;
            const passed = STATUSES.indexOf(tour.status || "ממתין") > idx;
            return (
              <div key={s} className="flex items-center gap-2 shrink-0">
                <div
                  className="px-3 py-1.5 rounded-full text-xs font-medium"
                  style={{
                    background: current
                      ? "#2C4A7C"
                      : passed
                        ? "#eef3fa"
                        : "#F5F0E8",
                    color: current ? "white" : passed ? "#4A7FA5" : "#B8A48A",
                  }}
                >
                  {s}
                </div>
                {idx < STATUSES.length - 1 && (
                  <span className="text-stone-300 text-xs">←</span>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Signed documents — each completed signing (src/app/api/sign/complete)
          persists its own PDF; surfaced here so it's never only an email
          attachment someone has to go dig up. */}
      {signedDocs.length > 0 && (
        <div className="card p-4">
          <h3 className="font-semibold text-stone-700 text-sm mb-3">
            מסמכים חתומים
          </h3>
          <div className="flex flex-col gap-2">
            {signedDocs.map((doc) => {
              const pr = doc.payment_request_id
                ? paymentRequests.find((p) => p.id === doc.payment_request_id)
                : null;
              const label = pr ? pr.client_name : tour.client_name;
              const signedAt = doc.signed_at
                ? new Date(doc.signed_at).toLocaleDateString("he-IL")
                : "";
              return (
                <a
                  key={doc.id}
                  href={doc.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between bg-stone-50 hover:bg-stone-100 rounded-lg px-4 py-2 text-sm transition-colors"
                >
                  <span className="text-stone-700">
                    📄 הזמנה חתומה — {label}
                  </span>
                  <span className="text-stone-400 text-xs">
                    {signedAt ? `נחתם ${signedAt}` : ""}
                  </span>
                </a>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          {/* Client */}
          <div className="card p-5">
            <h3 className="font-semibold text-stone-700 text-sm mb-4">
              פרטי לקוח
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                ["שם מזמין", tour.client_name],
                ["ח.פ / עמותה", tour.client_id],
                ["איש קשר", tour.contact_name],
                ["טלפון", tour.contact_phone],
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="text-stone-400 text-xs">{label}</div>
                  <div className="text-stone-800 font-medium">
                    {value || "—"}
                  </div>
                </div>
              ))}
              <div className="col-span-2">
                <div className="text-stone-400 text-xs">מייל</div>
                <div className="text-stone-800">
                  {tour.contact_email || "—"}
                </div>
              </div>
            </div>
          </div>

          {/* Paying bodies — the event itself stays one row; only who gets
              billed (and the sum of their amounts, which becomes
              total_amount) can split. See recalcTourFromPayers. */}
          {!isOfficeClosed && (
            <div className="card p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-stone-700 text-sm">
                  גופים משלמים
                </h3>
                {paymentRequests.length > 0 && (
                  <span className="text-xs text-stone-400">
                    סה"כ מפוצל: ₪
                    {paymentRequests
                      .reduce((s, r) => s + (parseFloat(r.amount) || 0), 0)
                      .toLocaleString("he-IL")}
                  </span>
                )}
              </div>

              {paymentRequests.length === 0 && !showAddPayer && (
                <div className="text-sm text-stone-500">
                  תשלום יחיד — {tour.client_name || "שם המזמין"}
                </div>
              )}

              {paymentRequests.length > 0 && (
                <div className="space-y-2">
                  {paymentRequests.map((pr) => {
                    const editing = editingPayerId === pr.id;
                    return (
                      <div
                        key={pr.id}
                        className="flex items-center justify-between bg-stone-50 rounded-lg px-4 py-2 text-sm"
                      >
                        <div>
                          <div className="font-medium text-stone-800">{pr.client_name}</div>
                          {editing ? (
                            <input
                              className="input text-xs mt-1 w-24"
                              type="number"
                              value={editPayerAmount}
                              onChange={(e) => setEditPayerAmount(e.target.value)}
                              autoFocus
                            />
                          ) : (
                            <div className="text-stone-500 text-xs">
                              ₪{parseFloat(pr.amount || 0).toLocaleString("he-IL")}
                            </div>
                          )}
                        </div>
                        {editing ? (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => saveEditPayer(pr.id)}
                              className="text-xs text-green-600 hover:underline"
                            >
                              שמור
                            </button>
                            <button
                              onClick={() => setEditingPayerId(null)}
                              className="text-xs text-stone-400 hover:underline"
                            >
                              ביטול
                            </button>
                          </div>
                        ) : pr.sent === "true" ? (
                          <span className="badge-gold text-xs px-3 py-1">✓ נשלח לנהח"ש</span>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="badge-yellow text-xs px-3 py-1">ממתין לשליחה</span>
                            {!isViewer && (
                              <>
                                <button
                                  onClick={() => openEditPayer(pr)}
                                  className="text-stone-400 hover:text-stone-700 text-xs"
                                >
                                  ערוך
                                </button>
                                <button
                                  onClick={() => removePayer(pr.id)}
                                  className="text-red-400 hover:text-red-600 text-xs"
                                >
                                  מחק
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {!alreadySentAccounting && !isViewer && (
                <>
                  {showAddPayer ? (
                    <div className="border-t border-stone-100 pt-4 space-y-3">
                      <div className="relative">
                        <input
                          className="input text-sm w-full"
                          placeholder="חיפוש/שם גוף משלם"
                          value={payerClientSearch}
                          onChange={(e) => {
                            setPayerClientSearch(e.target.value);
                            setPayerForm((f) => ({ ...f, client_name: e.target.value }));
                          }}
                        />
                        {payerClientResults.length > 0 && (
                          <div className="absolute z-10 w-full bg-white border border-stone-200 rounded-lg mt-1 shadow-sm max-h-40 overflow-y-auto">
                            {payerClientResults.map((c) => (
                              <div
                                key={c.id}
                                onClick={() => selectPayerClient(c)}
                                className="px-3 py-2 text-sm hover:bg-stone-50 cursor-pointer"
                              >
                                {c.name}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          className="input text-sm"
                          placeholder="איש קשר"
                          value={payerForm.contact_name}
                          onChange={(e) => setPayerForm((f) => ({ ...f, contact_name: e.target.value }))}
                        />
                        <input
                          className="input text-sm"
                          placeholder="סכום (₪)"
                          type="number"
                          value={payerForm.amount}
                          onChange={(e) => setPayerForm((f) => ({ ...f, amount: e.target.value }))}
                        />
                        <input
                          className="input text-sm"
                          placeholder="טלפון"
                          value={payerForm.contact_phone}
                          onChange={(e) => setPayerForm((f) => ({ ...f, contact_phone: e.target.value }))}
                        />
                        <input
                          className="input text-sm"
                          placeholder="מייל"
                          value={payerForm.contact_email}
                          onChange={(e) => setPayerForm((f) => ({ ...f, contact_email: e.target.value }))}
                        />
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={addPayer}
                          disabled={addingPayer || !payerForm.client_name || !payerForm.amount}
                          className="btn-primary text-xs"
                        >
                          {addingPayer ? "מוסיף..." : "הוסף גוף משלם"}
                        </button>
                        <button
                          onClick={() => {
                            setShowAddPayer(false);
                            setPayerClientSearch("");
                          }}
                          className="btn-secondary text-xs"
                        >
                          ביטול
                        </button>
                      </div>
                    </div>
                  ) : (
                    <button onClick={openAddPayer} className="btn-secondary text-xs">
                      {paymentRequests.length === 0
                        ? "+ פצל לכמה גופים משלמים"
                        : "+ הוסף גוף משלם נוסף"}
                    </button>
                  )}
                </>
              )}
            </div>
          )}

          {/* Event */}
          <div className="card p-5">
            <h3 className="font-semibold text-stone-700 text-sm mb-4">
              פרטי הפעילות
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
              {[
                ["אירוע", tour.event_type],
                ["מיקום", tour.location],
                ["תאריך", tour.date],
                ["שעה", tour.time],
                ["מספר משתתפים", tour.num_participants],
                ["תיאור משתתפים", tour.participants_desc],
              ].map(([label, value]) => (
                <div key={label}>
                  <div className="text-stone-400 text-xs">{label}</div>
                  <div className="text-stone-800">{value || "—"}</div>
                </div>
              ))}
              {tour.notes && (
                <div className="col-span-2">
                  <div className="text-stone-400 text-xs">הערות</div>
                  <div className="text-stone-800">{tour.notes}</div>
                </div>
              )}
            </div>
          </div>

          {/* Products — just the client-facing billing line */}
          <div className="card">
            <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
              <h3 className="font-semibold text-stone-700 text-sm">מוצרים</h3>
              {!addingProduct && !isViewer && (
                <button onClick={openProductForm} className="btn-secondary text-xs">
                  + הוסף מוצר
                </button>
              )}
            </div>

            {paymentRequests.length > 0 && (
              <div className="px-5 py-2 bg-amber-50 border-b border-amber-100 text-amber-700 text-xs">
                ⚠️ האירוע מפוצל בין גופים משלמים — הסכום הכולל נגזר מהם (ראה "גופים
                משלמים" למעלה). שינוי מחיר כאן לא ישנה את הסכום הכולל.
              </div>
            )}

            {addingProduct && !isViewer && (
              <form
                onSubmit={addProduct}
                className="px-5 py-4 bg-stone-50 border-b border-stone-100 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="label">מוצר</label>
                    <select
                      className="input"
                      value={productForm.product_id}
                      onChange={(e) => setProductForm((f) => ({ ...f, product_id: e.target.value }))}
                      required
                    >
                      <option value="">בחר מוצר...</option>
                      {products.map((p) => (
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
                {products.length === 0 && (
                  <p className="text-xs text-amber-700">
                    אין מוצרים מוגדרים — <Link href="/products" className="underline">הוסף מוצר</Link> קודם.
                  </p>
                )}
                <div className="flex gap-2">
                  <button type="submit" className="btn-primary text-xs">הוסף</button>
                  <button type="button" onClick={() => setAddingProduct(false)} className="btn-secondary text-xs">ביטול</button>
                </div>
              </form>
            )}

            {billingLines.length === 0 && !addingProduct ? (
              <div className="px-5 py-6 text-center text-stone-400 text-sm">אין מוצרים באירוע</div>
            ) : (
              <div className="divide-y divide-stone-100">
                {billingLines.map((billingLine) => {
                  const editing = editingProductId === billingLine.id;
                  return (
                    <div key={billingLine.id} className="px-5 py-3 flex items-center justify-between">
                      <div className="flex items-end gap-2">
                        <span className="font-medium text-stone-800">{billingLine.supplier_name}</span>
                        {editing ? (
                          <div className="flex items-end gap-2">
                            <div>
                              <label className="label">כמות</label>
                              <input
                                className="input w-16"
                                type="number"
                                value={editProductForm.quantity}
                                onChange={(e) => setEditProductForm((f) => ({ ...f, quantity: e.target.value }))}
                              />
                            </div>
                            <div>
                              <label className="label">מחיר ללקוח (₪)</label>
                              <input
                                className="input w-24"
                                type="number"
                                value={editProductForm.client_cost}
                                onChange={(e) => setEditProductForm((f) => ({ ...f, client_cost: e.target.value }))}
                              />
                            </div>
                          </div>
                        ) : (
                          <span className="text-stone-400 text-xs mr-2">
                            {billingLine.quantity} × ₪{billingLine.client_cost}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-brand-600 text-sm">
                          ₪{(parseFloat(billingLine.quantity || 1) * parseFloat(billingLine.client_cost || 0)).toLocaleString("he-IL")}
                        </span>
                        {!isViewer && (editing ? (
                          <>
                            <button
                              onClick={() => saveEditProduct(billingLine)}
                              className="text-xs text-green-600 hover:underline"
                            >
                              שמור
                            </button>
                            <button
                              onClick={() => setEditingProductId(null)}
                              className="text-xs text-stone-400 hover:underline"
                            >
                              ביטול
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              onClick={() => openEditProduct(billingLine)}
                              className="text-stone-400 hover:text-stone-700 text-xs"
                            >
                              ערוך
                            </button>
                            <button
                              onClick={() => deleteProduct(billingLine)}
                              className="text-red-400 hover:text-red-600 text-xs"
                            >
                              מחק מוצר
                            </button>
                          </>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Suppliers — pure internal cost, never billed to the client;
              whether added manually or cloned from a product's defaults */}
          <div className="card">
            <div className="px-5 py-4 border-b border-stone-100 flex items-center justify-between">
              <h3 className="font-semibold text-stone-700 text-sm">
                ספקים
              </h3>
              {!addingExpense && !isViewer && (
                <button
                  onClick={openExpenseForm}
                  className="btn-secondary text-xs"
                >
                  + הוסף
                </button>
              )}
            </div>

            {addingExpense && !isViewer && (
              <form
                onSubmit={addExpense}
                className="px-5 py-4 bg-stone-50 border-b border-stone-100 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  <div>
                    <label className="label">ספק</label>
                    <select
                      className="input"
                      value={expenseForm.supplier_id}
                      onChange={(e) => {
                        const sup = suppliers.find(
                          (s) => s.id === e.target.value,
                        );
                        setExpenseForm((f) => ({
                          ...f,
                          supplier_id: e.target.value,
                          supplier_name: sup ? sup.name : "",
                          role: sup ? sup.role || "" : "",
                          type: sup ? sup.type || "" : "",
                          quantity: sup
                            ? sup.type === "ספק חיצוני"
                              ? tour?.num_participants || "1"
                              : "1"
                            : f.quantity,
                          my_cost: sup
                            ? String(sup.my_rate || sup.default_rate || "")
                            : f.my_cost,
                        }));
                      }}
                    >
                      <option value="">בחר ספק...</option>
                      {suppliers.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                      <option value="other">אחר</option>
                    </select>
                  </div>
                  {expenseForm.supplier_id === "other" && (
                    <div>
                      <label className="label">שם ספק</label>
                      <input
                        className="input"
                        value={expenseForm.supplier_name}
                        onChange={(e) =>
                          setExpenseForm((f) => ({
                            ...f,
                            supplier_name: e.target.value,
                          }))
                        }
                      />
                    </div>
                  )}
                  <div>
                    <label className="label">כמות</label>
                    <input
                      className="input"
                      type="number"
                      min="1"
                      value={expenseForm.quantity}
                      onChange={(e) =>
                        setExpenseForm((f) => ({
                          ...f,
                          quantity: e.target.value,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="label">עלות לי ליחידה (₪)</label>
                    <input
                      className="input"
                      type="number"
                      value={expenseForm.my_cost}
                      onChange={(e) =>
                        setExpenseForm((f) => ({
                          ...f,
                          my_cost: e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                  <div>
                    <label className="label">הערה</label>
                    <input
                      className="input"
                      value={expenseForm.notes}
                      onChange={(e) =>
                        setExpenseForm((f) => ({ ...f, notes: e.target.value }))
                      }
                    />
                  </div>
                </div>

                {/* Live calculation preview */}
                {fMy > 0 && (
                  <div
                    className="rounded-lg px-4 py-3 text-xs flex gap-6"
                    style={{ background: "#eef3fa" }}
                  >
                    <span className="text-stone-500">
                      כמות: <strong>{fQty}</strong>
                    </span>
                    <span className="text-stone-500">
                      סה"כ:{" "}
                      <strong className="text-stone-800">
                        ₪{fTotalMy.toLocaleString("he-IL")}
                      </strong>
                    </span>
                  </div>
                )}

                <div className="flex gap-2">
                  <button type="submit" className="btn-primary text-xs">
                    שמור
                  </button>
                  <button
                    type="button"
                    onClick={() => setAddingExpense(false)}
                    className="btn-secondary text-xs"
                  >
                    ביטול
                  </button>
                </div>
              </form>
            )}

            {ungroupedExpenses.length === 0 && !addingExpense ? (
              <div className="px-5 py-6 text-center text-stone-400 text-sm">
                אין הוצאות רשומות
              </div>
            ) : (
              ungroupedExpenses.length > 0 && (
                <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr
                      style={{ background: "#F5F0E8" }}
                      className="border-b border-stone-100"
                    >
                      <th className="text-right px-4 py-2 font-medium text-stone-500 text-xs">
                        ספק
                      </th>
                      <th className="text-right px-4 py-2 font-medium text-stone-500 text-xs">
                        כמות
                      </th>
                      <th className="text-right px-4 py-2 font-medium text-stone-500 text-xs">
                        עלות לי
                      </th>
                      <th className="text-right px-4 py-2 font-medium text-stone-500 text-xs">
                        סה"כ
                      </th>
                      <th className="px-4 py-2"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-50">
                    {ungroupedExpenses.map((exp) => {
                      const qty = parseFloat(exp.quantity || 1);
                      const myCost = parseFloat(exp.my_cost || exp.amount || 0);
                      const editing = editingExpenseId === exp.id;
                      return (
                        <tr key={exp.id} className="hover:bg-stone-50">
                          <td className="px-4 py-2 font-medium text-stone-800">
                            {exp.supplier_name}
                            {exp.product_id && productNameByGroup[exp.product_id] && (
                              <span className="text-stone-400 text-xs mr-1">
                                (מ: {productNameByGroup[exp.product_id]})
                              </span>
                            )}
                            {editing ? (
                              <input
                                className="input mt-1"
                                value={editExpenseForm.notes}
                                onChange={(e) =>
                                  setEditExpenseForm((f) => ({ ...f, notes: e.target.value }))
                                }
                                placeholder="הערה"
                              />
                            ) : (
                              exp.notes && (
                                <span className="text-stone-400 text-xs mr-1">
                                  {" "}
                                  ({exp.notes})
                                </span>
                              )
                            )}
                          </td>
                          <td className="px-4 py-2 text-stone-600">
                            {editing ? (
                              <input
                                className="input w-16"
                                type="number"
                                value={editExpenseForm.quantity}
                                onChange={(e) =>
                                  setEditExpenseForm((f) => ({ ...f, quantity: e.target.value }))
                                }
                              />
                            ) : (
                              qty
                            )}
                          </td>
                          <td className="px-4 py-2 text-stone-600">
                            {editing ? (
                              <input
                                className="input w-20"
                                type="number"
                                value={editExpenseForm.my_cost}
                                onChange={(e) =>
                                  setEditExpenseForm((f) => ({ ...f, my_cost: e.target.value }))
                                }
                              />
                            ) : (
                              `₪${myCost.toLocaleString("he-IL")}`
                            )}
                          </td>
                          <td className="px-4 py-2 font-medium text-stone-800">
                            ₪{(qty * myCost).toLocaleString("he-IL")}
                          </td>
                          <td className="px-4 py-2">
                            {!isViewer && (editing ? (
                              <div className="flex gap-2">
                                <button
                                  onClick={() => saveEditExpense(exp.id)}
                                  className="text-xs text-green-600 hover:underline"
                                >
                                  שמור
                                </button>
                                <button
                                  onClick={() => setEditingExpenseId(null)}
                                  className="text-xs text-stone-400 hover:underline"
                                >
                                  ביטול
                                </button>
                              </div>
                            ) : (
                              <div className="flex gap-2">
                                <button
                                  onClick={() => openEditExpense(exp)}
                                  className="text-stone-400 hover:text-stone-700 text-xs"
                                >
                                  ערוך
                                </button>
                                <button
                                  onClick={() => deleteExpense(exp.id)}
                                  className="text-red-400 hover:text-red-600 text-xs"
                                >
                                  מחק
                                </button>
                              </div>
                            ))}
                          </td>
                        </tr>
                      );
                    })}
                    <tr
                      className="border-t-2 border-stone-200"
                      style={{ background: "#F5F0E8" }}
                    >
                      <td
                        className="px-4 py-2 font-bold text-stone-700 text-xs"
                        colSpan={3}
                      >
                        סה"כ הוצאות
                      </td>
                      <td className="px-4 py-2 font-bold text-stone-800">
                        ₪
                        {expenses
                          .reduce(
                            (sum, e) =>
                              sum +
                              parseFloat(e.quantity || "1") *
                                parseFloat(e.my_cost || e.amount || 0),
                            0,
                          )
                          .toLocaleString("he-IL")}
                      </td>
                      <td></td>
                    </tr>
                  </tbody>
                </table>
                </div>
              )
            )}
          </div>
        </div>

        {/* Finance */}
        <div className="card p-5 space-y-3 h-fit">
          <h3 className="font-semibold text-stone-700 text-sm mb-2">
            סיכום פיננסי
          </h3>
          {[
            ["אופן תשלום", tour.payment_method || "—"],
            ["סה״כ תשלום", `₪${totalAmount.toLocaleString("he-IL")}`],
            ["הוצאות ספקים", `-₪${expensesTotal.toLocaleString("he-IL")}`],
            ["עמלה (15%)", `-₪${commission.toLocaleString("he-IL")}`],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between text-sm">
              <span className="text-stone-500">{label}</span>
              <span className="font-medium">{value}</span>
            </div>
          ))}
          <div className="border-t border-stone-100 pt-3 flex justify-between text-sm">
            <span className="font-semibold text-stone-700">רווח נטו</span>
            <span className="font-bold text-green-700 text-base">
              ₪{netPayment.toLocaleString("he-IL")}
            </span>
          </div>
        </div>
      </div>

    </div>
  );
}
