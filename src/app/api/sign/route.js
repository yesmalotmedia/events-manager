import { readCsv } from '@/lib/csv'
import { createSignToken } from '@/lib/signTokens'

export const dynamic = 'force-dynamic'

// Create a sign token for a tour
export async function POST(request) {
  try {
    const { tourId, paymentRequestId } = await request.json()
    const tours = readCsv('tours.csv')
    const tour = tours.find(t => t.id === tourId)
    if (!tour) return Response.json({ error: 'אירוע לא נמצא' }, { status: 404 })

    if (paymentRequestId) {
      const paymentRequests = readCsv('payment_requests.csv')
      const pr = paymentRequests.find(r => r.id === String(paymentRequestId) && r.tour_id === tourId)
      if (!pr) return Response.json({ error: 'גוף משלם לא נמצא' }, { status: 404 })
    }

    const token = createSignToken(tourId, paymentRequestId)
    const signUrl = `${process.env.NEXT_PUBLIC_APP_URL}/sign/${token}`

    return Response.json({ token, signUrl })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
