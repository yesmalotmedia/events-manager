import { readCsv } from "@/lib/csv";
import { renderToBuffer } from "@react-pdf/renderer";
import { TourGroupPdfDocument } from "@/components/ui/TourGroupPdf";
import { getLogoBuffer } from "@/lib/logoData";
import { Resend } from "resend";
import { createElement } from "react";
import { isHiba } from "@/lib/theme";

export const dynamic = "force-dynamic";

// Sends the combined multi-tour PDF (unsigned) to a single recipient —
// used for the "PDF to me" step when sending a consolidated invitation,
// mirroring what /api/send-email does for a single tour. The client-facing
// link email itself still goes through the existing /api/send-email with
// skipPdf, since that part needs no multi-tour awareness.
export async function POST(request) {
  const resend = new Resend(process.env.RESEND_API_KEY);
  try {
    const { tourIds, toMe, subject, message } = await request.json();
    if (!Array.isArray(tourIds) || tourIds.length === 0) {
      return Response.json({ error: "חסרים אירועים" }, { status: 400 });
    }
    if (!toMe || !toMe.trim()) {
      return Response.json({ error: "לא הוזנה כתובת מייל" }, { status: 400 });
    }

    const tours = readCsv("tours.csv");
    const ids = tourIds.map(String);
    const groupTours = ids.map((id) => tours.find((t) => t.id === id)).filter(Boolean);
    if (groupTours.length === 0) {
      return Response.json({ error: "אירועים לא נמצאו" }, { status: 404 });
    }

    const logoBuffer = getLogoBuffer();
    const buffer = await renderToBuffer(
      createElement(TourGroupPdfDocument, { tours: groupTours, logoBuffer }),
    );
    const fileName = `${groupTours[0].client_name}_מרוכז.pdf`.replace(/[\/\\:]/g, "");

    const titleLine = subject || `רוח צפת | הזמנה מרוכזת — ${groupTours.length} אירועים`;
    const accent = isHiba(groupTours[0].event_type) ? "#C4552A" : "#2C4A7C";
    const bg = isHiba(groupTours[0].event_type) ? "#F3EDE4" : "#F5F0E8";
    const border = isHiba(groupTours[0].event_type) ? "#C9C1B3" : "#E8DFD0";

    const htmlBody = `
      <div dir="rtl" style="font-family:Arial,sans-serif;max-width:600px;margin:auto;">
        <div style="background:${accent};padding:24px;border-radius:8px 8px 0 0;">
          <h2 style="color:white;margin:0;font-size:18px;">${titleLine}</h2>
        </div>
        <div style="background:${bg};padding:24px;border:1px solid ${border};border-top:none;border-radius:0 0 8px 8px;">
          <p style="color:#2A1F14;white-space:pre-line;margin:0;">${message || ""}</p>
        </div>
      </div>
    `;

    const { error } = await resend.emails.send({
      from: `רוח צפת <${process.env.RESEND_FROM}>`,
      to: toMe.trim(),
      subject: titleLine,
      html: htmlBody,
      attachments: [{ filename: fileName, content: buffer }],
    });
    if (error) throw new Error(error.message || JSON.stringify(error));

    return Response.json({ success: true });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
