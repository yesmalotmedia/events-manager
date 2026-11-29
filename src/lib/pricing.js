// Client-facing price breakdown: one "tour" line, then separately-billed
// add-ons split into two sections ("טעימות" / "תוספת"). Only add_to_total
// expenses count toward the total shown here at all — items already folded
// into the package price are internal cost tracking, not something the
// client pays extra for.
//
// Within add_to_total items, suppliers of type "תוכן" (the show's own
// content — musicians etc.) are never itemized individually, even by a
// generic role label: their cost is folded silently into the single tour
// line. Only type "ספק חיצוני" items (tastings, venue fees, and other
// genuinely external add-ons) are broken out as separate line items.
//
// An expense's own stored `type` can be stale or missing (e.g. rows
// created before this field existed), so the supplier's *current* type is
// looked up by supplier_id and takes priority — classification is always
// resolved fresh, never dependent on what happened to be saved at creation
// time.
//
// A Product's own `category` can also be "תוכן" — e.g. a whole performance
// package sold as a Product (not the tour's content_amount field) should
// show as part of the headline tour line too, not get itemized alongside
// genuine add-ons like tastings.
export function getItemizedPricing(tour, expenses, suppliers = []) {
  const billable = expenses.filter((e) => e.add_to_total === "true");

  const resolveType = (e) => {
    const sup = suppliers.find((s) => s.id === e.supplier_id);
    return (sup && sup.type) || e.type || "";
  };
  const isContent = (e) => resolveType(e) === "תוכן" || e.category === "תוכן";

  const lineAmount = (e) =>
    parseFloat(e.quantity || 1) * parseFloat(e.client_cost || e.my_cost || 0);

  const contentExtra = billable
    .filter((e) => isContent(e))
    .reduce((s, e) => s + lineAmount(e), 0);

  const external = billable.filter((e) => !isContent(e));

  const toLine = (e) => {
    const quantity = parseFloat(e.quantity || 1);
    const unitPrice = parseFloat(e.client_cost || e.my_cost || 0);
    return {
      name: e.role || e.supplier_name,
      notes: e.notes || "",
      quantity,
      unitPrice,
      amount: quantity * unitPrice,
    };
  };

  const tastings = external.filter((e) => e.category === "טעימות").map(toLine);
  const addOns = external.filter((e) => e.category !== "טעימות").map(toLine);

  const sum = (lines) => lines.reduce((s, l) => s + l.amount, 0);

  return {
    contentAmount: parseFloat(tour.content_amount || 0) + contentExtra,
    tastings,
    tastingsTotal: sum(tastings),
    addOns,
    addOnsTotal: sum(addOns),
    grandTotal: parseFloat(tour.total_amount || 0),
  };
}
