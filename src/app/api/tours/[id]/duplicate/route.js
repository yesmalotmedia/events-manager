import { readCsv, writeCsv, getNextId } from '@/lib/csv'
import { calcNet } from '@/lib/netCalc'

export async function POST(request, { params }) {
  try {
    const tours = readCsv('tours.csv')
    const original = tours.find(t => t.id === params.id)
    if (!original) return Response.json({ error: 'אירוע לא נמצא' }, { status: 404 })

    // A duplicate is a full copy of the event (products, suppliers, every
    // other field) under a new internal id — only date/time/status/
    // accounting state reset, since those are specific to the new
    // occurrence. Expenses get their own new ids but keep the same
    // product_id grouping string; that's fine, grouping is always scoped
    // to one tour_id anyway.
    const newId = getNextId(tours)
    const allExpenses = readCsv('expenses.csv')
    const originalExpenses = allExpenses.filter(e => e.tour_id === params.id)
    let nextExpenseId = parseInt(getNextId(allExpenses))
    const clonedExpenses = originalExpenses.map(e => ({
      ...e,
      id: String(nextExpenseId++),
      tour_id: newId,
    }))

    const totalAmount = parseFloat(original.total_amount || '0') || 0
    const { expTotal, commission, net } = calcNet(totalAmount, clonedExpenses)

    const duplicate = {
      ...original,
      id: newId,
      timestamp: new Date().toLocaleString('he-IL'),
      date: '',
      time: '',
      status: 'ממתין',
      sent_to_accounting: 'false',
      accounting_request_id: '',
      // Not this occurrence's event — reusing it made syncTourToCalendar
      // (an update, not an insert, whenever this id is set) move the
      // ORIGINAL's calendar entry to the duplicate's date instead of
      // giving the duplicate its own. Empty here means the next save
      // creates a fresh event instead.
      calendar_event_id: '',
      expenses_total: String(expTotal),
      commission: String(commission),
      net_payment: String(net),
      balance: '0',
    }

    tours.push(duplicate)
    writeCsv('tours.csv', tours)
    if (clonedExpenses.length > 0) {
      writeCsv('expenses.csv', [...allExpenses, ...clonedExpenses])
    }
    return Response.json(duplicate, { status: 201 })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
