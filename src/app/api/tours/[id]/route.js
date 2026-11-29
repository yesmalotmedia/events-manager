import { syncTourToSheet } from '@/lib/sheetsSync'
import { readCsv, writeCsv } from '@/lib/csv'
import { recalcTourNet, recalcTourFromPayers } from '@/lib/netCalc'
import { syncTourToCalendar, deleteTourFromCalendar } from '@/lib/calendar'
import { syncAccountingTransaction } from '@/lib/accountingSync'
import { findConflictingTours } from '@/lib/collisions'
import { readPdf } from '@/lib/pdfStorage'

export async function GET(request, { params }) {
  try {
    const tours = readCsv('tours.csv')
    const tour = tours.find(t => t.id === params.id)
    if (!tour) return Response.json({ error: 'לא נמצא' }, { status: 404 })

    const expenses = readCsv('expenses.csv').filter(e => e.tour_id === params.id)

    // Every completed signing produces a permanently stored PDF (see
    // src/app/api/sign/complete/route.js) — surface its link here so the
    // tour page can show it instead of it only ever existing as an email
    // attachment. Tokens signed before that persistence existed have no
    // stored file — skip those rather than show a link that 404s.
    const signedDocs = readCsv('sign_tokens.csv')
      .filter(t => t.tour_id === params.id && t.status === 'signed' && readPdf(`S${t.id}`))
      .map(t => ({
        id: t.id,
        payment_request_id: t.payment_request_id || '',
        signed_at: t.signed_at,
        url: `/api/doc/S${t.id}`,
      }))

    return Response.json({ ...tour, expenses, signedDocs })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}

export async function PUT(request, { params }) {
  try {
    const body = await request.json()
    const tours = readCsv('tours.csv')
    const idx = tours.findIndex(t => t.id === params.id)
    if (idx === -1) return Response.json({ error: 'לא נמצא' }, { status: 404 })
    tours[idx] = { ...tours[idx], ...body, id: params.id }
    // total_amount may have just changed (e.g. editing content_amount in
    // the form) — recompute net/commission from it and the tour's current
    // expenses, same as the expenses endpoints do, instead of leaving
    // whatever net_payment happened to be stored before this edit.
    const expenses = readCsv('expenses.csv')
    recalcTourNet(tours, idx, expenses)
    // If this event is split across paying bodies, their amounts (not
    // whatever total_amount this edit just computed from content/add-ons)
    // are the real source of total_amount — reassert that invariant so
    // an unrelated edit here can't silently clobber it.
    const paymentRequests = readCsv('payment_requests.csv')
    recalcTourFromPayers(tours, idx, paymentRequests, expenses)
    syncAccountingTransaction(tours[idx])

    // Keep the calendar in sync with any date/time/details change — needs
    // to happen before the write so a newly-created event's id gets saved.
    try {
      tours[idx].calendar_event_id = await syncTourToCalendar(tours[idx]) || ''
    } catch (e) {
      console.error('Calendar sync error:', e.message)
    }

    // Computed against every other tour (own previous date/time excluded
    // by id, not by position) — advisory only, same as on create.
    const conflicts = findConflictingTours(tours, tours[idx], params.id)

    writeCsv('tours.csv', tours)
    syncTourToSheet(tours[idx]).catch(e => console.error('Sheets sync error:', e.message))
    return Response.json({
      ...tours[idx],
      conflicts: conflicts.map(t => ({ id: t.id, client_name: t.client_name, date: t.date, time: t.time, event_type: t.event_type })),
    })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  try {
    const tours = readCsv('tours.csv')
    const tour = tours.find(t => t.id === params.id)
    const filtered = tours.filter(t => t.id !== params.id)
    writeCsv('tours.csv', filtered)

    const expenses = readCsv('expenses.csv')
    writeCsv('expenses.csv', expenses.filter(e => e.tour_id !== params.id))

    // Deleting a tour previously left its transactions and calendar event
    // behind — a stray "credit" row for an event that no longer exists
    // silently inflates the accounting balance, and a stray calendar
    // event outlives the booking it was for.
    const transactions = readCsv('transactions.csv')
    writeCsv('transactions.csv', transactions.filter(t => t.tour_id !== params.id))

    const paymentRequests = readCsv('payment_requests.csv')
    writeCsv('payment_requests.csv', paymentRequests.filter(r => r.tour_id !== params.id))

    if (tour) {
      deleteTourFromCalendar(tour).catch(e => console.error('Calendar delete error:', e.message))
    }

    return Response.json({ success: true })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
