import { readCsv, writeCsv, getNextId } from '@/lib/csv'
import { syncTourToSheet } from '@/lib/sheetsSync'
import { calcNet } from '@/lib/netCalc'
import { syncTourToCalendar } from '@/lib/calendar'
import { findConflictingTours } from '@/lib/collisions'

function makeTimestamp() {
  const d = new Date()
  const pad = n => String(n).padStart(2, '0')
  return `${pad(d.getDate())}/${pad(d.getMonth()+1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}

export const dynamic = 'force-dynamic'

export async function GET(request) {
  try {
    const tours = readCsv('tours.csv')
    const { searchParams } = new URL(request.url)
    const search = searchParams.get('search') || ''
    const status = searchParams.get('status') || ''

    let filtered = tours
    if (search) {
      const q = search.toLowerCase()
      filtered = filtered.filter(t =>
        (t.client_name || '').toLowerCase().includes(q) ||
        (t.event_type || '').toLowerCase().includes(q) ||
        (t.location || '').toLowerCase().includes(q)
      )
    }
    if (status) filtered = filtered.filter(t => t.status === status)

    return Response.json(filtered)
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}

export async function POST(request) {
  try {
    const body = await request.json()
    const tours = readCsv('tours.csv')
    const timestamp = makeTimestamp()
    const totalAmount = parseFloat(body.total_amount || '0') || 0
    // No expenses exist yet for a brand-new tour — net is computed from
    // total_amount alone here. A tour that never gets a single expense
    // added (no suppliers at all) would otherwise keep net_payment at
    // whatever it's created with forever, since nothing else recomputes it.
    const { expTotal, commission, net } = calcNet(totalAmount, [])

    const newTour = {
      id: getNextId(tours),
      timestamp,
      client_name: body.client_name || '',
      client_id: body.client_id || '',
      contact_name: body.contact_name || '',
      contact_phone: body.contact_phone || '',
      contact_email: body.contact_email || '',
      participants_desc: body.participants_desc || '',
      num_participants: body.num_participants || '',
      event_type: body.event_type || '',
      notes: body.notes || '',
      date: body.date || '',
      time: body.time || '',
      location: body.location || '',
      payment_method: body.payment_method || '',
      total_amount: body.total_amount || '0',
      content_amount: body.content_amount || body.total_amount || '0',
      expenses_total: String(expTotal),
      commission: String(commission),
      net_payment: String(net),
      balance: '',
      status: body.status || 'ממתין',
      sent_to_accounting: 'false',
      accounting_request_id: '',
      sheets_row: '',
      calendar_event_id: '',
      // closed_by_office: booked via רוח צפת's own office, which reports
      // to accounting itself — "שלח לנהח״ש" is hidden for these.
      // event_occurred: a deliberate confirmation (distinct from
      // sent_to_accounting) that such a tour actually happened, so
      // supplier debt is still tracked correctly for it.
      closed_by_office: body.closed_by_office ? 'true' : 'false',
      event_occurred: 'false',
    }

    // Calendar needs to happen before the write — we need the event id
    // it returns in order to store it for later updates/deletes.
    try {
      newTour.calendar_event_id = await syncTourToCalendar(newTour) || ''
    } catch (e) {
      console.error('Calendar sync error:', e.message)
    }

    // Computed against the tours that existed before this one — advisory
    // only (never blocks the save), so the caller can warn without us
    // having to decide what "resolving" a conflict would even mean.
    const conflicts = findConflictingTours(tours, newTour)

    tours.push(newTour)
    writeCsv('tours.csv', tours)

    // Sync to sheet in background (don't block response)
    syncTourToSheet(newTour).catch(e => console.error('Sheets sync error:', e.message))

    return Response.json(
      {
        ...newTour,
        conflicts: conflicts.map(t => ({ id: t.id, client_name: t.client_name, date: t.date, time: t.time, event_type: t.event_type })),
      },
      { status: 201 },
    )
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
