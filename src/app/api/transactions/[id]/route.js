import { readCsv, writeCsv } from '@/lib/csv'

export async function PUT(request, { params }) {
  try {
    const body = await request.json()
    const transactions = readCsv('transactions.csv')
    const idx = transactions.findIndex(t => t.id === params.id)
    if (idx === -1) return Response.json({ error: 'לא נמצא' }, { status: 404 })
    transactions[idx] = { ...transactions[idx], ...body, id: params.id }
    writeCsv('transactions.csv', transactions)
    return Response.json(transactions[idx])
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}

export async function DELETE(request, { params }) {
  try {
    const transactions = readCsv('transactions.csv')
    writeCsv('transactions.csv', transactions.filter(t => t.id !== params.id))
    return Response.json({ success: true })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
