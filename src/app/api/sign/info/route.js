import { readCsv } from '@/lib/csv'
import { getSignToken } from '@/lib/signTokens'
import { getItemizedPricing } from '@/lib/pricing'

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url)
    const token = searchParams.get('token')
    if (!token) return Response.json({ error: 'קישור לא תקין' }, { status: 400 })

    const tokenRecord = getSignToken(token)
    if (!tokenRecord) return Response.json({ error: 'קישור לא תקין או פג תוקף' }, { status: 404 })
    if (tokenRecord.status === 'signed') return Response.json({ error: 'ההזמנה כבר נחתמה' }, { status: 400 })

    // A group token (several tours under one signature) carries its own
    // list of tour ids — handled entirely separately from the single-tour
    // path below, which keeps running exactly as before for every other
    // token.
    if (tokenRecord.tour_ids) {
      const tourIds = JSON.parse(tokenRecord.tour_ids)
      const allTours = readCsv('tours.csv')
      const groupTours = tourIds.map(id => allTours.find(t => t.id === id)).filter(Boolean)
      if (groupTours.length === 0) return Response.json({ error: 'אירועים לא נמצאו' }, { status: 404 })
      const groupTotal = groupTours.reduce((s, t) => s + (parseFloat(t.total_amount) || 0), 0)
      return Response.json({ tours: groupTours, groupTotal })
    }

    const tours = readCsv('tours.csv')
    const tour = tours.find(t => t.id === tokenRecord.tour_id)
    if (!tour) return Response.json({ error: 'אירוע לא נמצא' }, { status: 404 })

    const allExpenses = readCsv('expenses.csv')
    const tourExpenses = allExpenses.filter(e => e.tour_id === tour.id)
    const suppliers = readCsv('suppliers.csv')

    // A sign link can be addressed to one specific paying body (a split
    // event) rather than the tour's own default contact — in that case the
    // link should identify that body and its own slice of the total, not
    // the tour's general contact/amount or itemized breakdown. The whole
    // event's pricing isn't this body's business, so it's never put on
    // the wire here at all — not just left unrendered client-side.
    let displayTour = tour
    let payerAmount = null
    let pricing = null
    if (tokenRecord.payment_request_id) {
      const paymentRequests = readCsv('payment_requests.csv')
      const pr = paymentRequests.find(
        (r) => r.id === tokenRecord.payment_request_id && r.tour_id === tour.id,
      )
      if (pr) {
        // An explicit allowlist, not a spread-and-override of the real
        // tour — the sign page only needs these fields, and nothing
        // internal (total_amount, commission, net_payment, status,
        // accounting ids, ...) belongs on the wire to a single paying
        // body who should only ever see its own slice.
        displayTour = {
          id: tour.id,
          client_name: pr.client_name || tour.client_name,
          client_id: pr.client_id || tour.client_id,
          contact_name: pr.contact_name || tour.contact_name,
          contact_phone: pr.contact_phone || tour.contact_phone,
          contact_email: pr.contact_email || tour.contact_email,
          participants_desc: tour.participants_desc,
          num_participants: tour.num_participants,
          event_type: tour.event_type,
          notes: tour.notes,
          date: tour.date,
          time: tour.time,
          location: tour.location,
          payment_method: tour.payment_method,
        }
        payerAmount = parseFloat(pr.amount) || 0
      }
    }
    if (pricing === null && payerAmount === null) {
      pricing = getItemizedPricing(tour, tourExpenses, suppliers)
    }

    return Response.json({ tour: displayTour, pricing, payerAmount })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
