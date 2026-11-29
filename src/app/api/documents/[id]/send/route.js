import { readCsv } from '@/lib/csv'
import { generateOrderHtml } from '@/lib/documentGenerator'
import { Resend } from 'resend'

// Uses Resend (HTTPS API), not the Gmail SMTP mailer in @/lib/mailer —
// outbound SMTP (ports 465 and 587) is blocked entirely on Railway's
// network, confirmed via deploy logs (ETIMEDOUT at the TCP connection
// stage). HTTPS doesn't have that problem.
export async function POST(request, { params }) {
  const resend = new Resend(process.env.RESEND_API_KEY)
  try {
    const body = await request.json()
    const { to, cc, type } = body

    const tours = readCsv('tours.csv')
    const tour = tours.find(t => t.id === params.id)
    if (!tour) return Response.json({ error: 'לא נמצא' }, { status: 404 })

    const html = generateOrderHtml(tour, type || 'order')
    const docTitle = type === 'quote' ? 'הצעת מחיר' : 'הזמנה'
    const filename = `${tour.client_name}_${tour.date || ''}_${docTitle}.html`.replace(/\//g, '')

    const emailBody = `
      <div dir="rtl" style="font-family:Arial,sans-serif; font-size:14px; color:#1c1917;">
        <p>היי 😊</p>
        <p>מצורפת ${docTitle} עבור: <strong>${tour.event_type || 'הפעילות'}</strong></p>
        <p>תאריך: ${tour.date || '—'} | מיקום: ${tour.location || '—'}</p>
        <br>
        <p>לפרטים נוספים ניתן לפנות אלינו.</p>
        <br>
        <p style="color:#78716c; font-size:12px;">מיאל | רוח צפת</p>
      </div>
    `

    const recipients = Array.isArray(to) ? to : [to]
    const ccList = cc && cc.length > 0 ? (Array.isArray(cc) ? cc : [cc]) : undefined

    // resend.emails.send() returns {data, error} and does NOT throw on
    // API-level failures — must check manually or a rejected send
    // silently reports success.
    const { error } = await resend.emails.send({
      from: `רוח צפת <${process.env.RESEND_FROM}>`,
      to: recipients,
      cc: ccList,
      subject: `רוח צפת | ${docTitle} - ${tour.client_name}`,
      html: emailBody,
      attachments: [
        { filename, content: html },
      ],
    })
    if (error) throw new Error(error.message || JSON.stringify(error))

    return Response.json({ success: true })
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 })
  }
}
