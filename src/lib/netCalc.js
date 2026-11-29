// Net = (total - my costs) * 85%, commission = gross * 15%. Must be
// recomputed any time total_amount OR the tour's expenses change — not
// only from the expenses endpoints, or a tour with zero expenses (no
// suppliers at all) keeps whatever net_payment it was created with
// ("0") forever, since nothing else ever triggers the calculation.
export function calcNet(totalAmount, expenses) {
  const myCosts = expenses.reduce((sum, e) => {
    const qty = parseFloat(e.quantity || 1);
    const cost = parseFloat(e.my_cost || e.amount || 0);
    return sum + qty * cost;
  }, 0);
  const gross = totalAmount - myCosts;
  return {
    expTotal: myCosts,
    commission: Math.round(gross * 0.15),
    net: Math.round(gross * 0.85),
  };
}

// Recomputes and writes expenses_total/commission/net_payment onto
// tours[tourIdx] in place, from its current total_amount and expenses.
export function recalcTourNet(tours, tourIdx, expenses) {
  const totalAmount = parseFloat(tours[tourIdx].total_amount) || 0;
  const tourExpenses = expenses.filter((e) => e.tour_id === tours[tourIdx].id);
  const { expTotal, commission, net } = calcNet(totalAmount, tourExpenses);
  tours[tourIdx].expenses_total = String(expTotal);
  tours[tourIdx].commission = String(commission);
  tours[tourIdx].net_payment = String(net);
}

// When an event is billed to several paying bodies (see
// src/app/api/tours/[id]/payment-requests), the sum of what they're each
// paying IS the event's total_amount — not the other way around. Call
// this after any add/edit/delete of a payment-request row to keep
// total_amount (and therefore expenses_total/commission/net_payment) in
// sync with the payer list. With zero payer rows left (the split was
// undone), total_amount is left alone — it reverts to being whatever the
// tour's own content/add-on pricing says, same as a tour that was never
// split.
export function recalcTourFromPayers(tours, tourIdx, paymentRequests, expenses) {
  const tourId = tours[tourIdx].id;
  const rows = paymentRequests.filter((r) => r.tour_id === tourId);
  if (rows.length === 0) return;
  const sum = rows.reduce((s, r) => s + (parseFloat(r.amount) || 0), 0);
  tours[tourIdx].total_amount = String(sum);
  recalcTourNet(tours, tourIdx, expenses);
}
