import { renderToBuffer } from "@react-pdf/renderer";
import { createElement } from "react";
import { HibaEpkPdfDocument } from "@/components/ui/HibaEpkPdf";
import { HIBA_BAND, HIBA_SHOWS, HIBA_NOTES, HIBA_CONTACT } from "@/lib/hibaEpk";
import { getCurrentQuotePdfPassword } from "@/lib/hibaQuotePassword";

export const dynamic = "force-dynamic";

export async function GET(request) {
  const password = new URL(request.url).searchParams.get("password") || "";
  if (password !== getCurrentQuotePdfPassword()) {
    return Response.json({ error: "סיסמה שגויה" }, { status: 401 });
  }
  try {
    const buffer = await renderToBuffer(
      createElement(HibaEpkPdfDocument, {
        band: HIBA_BAND,
        shows: HIBA_SHOWS,
        notes: HIBA_NOTES,
        contact: HIBA_CONTACT,
      }),
    );

    return new Response(buffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'inline; filename="hiba-haatzaat-mechir.pdf"',
      },
    });
  } catch (e) {
    console.error(e);
    return Response.json({ error: e.message }, { status: 500 });
  }
}
