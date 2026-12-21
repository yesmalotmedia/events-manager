import { readCsv } from "@/lib/csv";
import { createGroupSignToken } from "@/lib/signTokens";

export const dynamic = "force-dynamic";

// Create a sign token covering several tours at once — see
// src/lib/signTokens.js createGroupSignToken. Distinct endpoint from
// POST /api/sign, which only ever creates a single-tour token.
export async function POST(request) {
  try {
    const { tourIds } = await request.json();
    if (!Array.isArray(tourIds) || tourIds.length < 2) {
      return Response.json({ error: "יש לבחור לפחות שני אירועים" }, { status: 400 });
    }
    const tours = readCsv("tours.csv");
    const ids = tourIds.map(String);
    const found = ids.filter((id) => tours.some((t) => t.id === id));
    if (found.length !== ids.length) {
      return Response.json({ error: "חלק מהאירועים לא נמצאו" }, { status: 404 });
    }

    const token = createGroupSignToken(ids);
    const signUrl = `${process.env.NEXT_PUBLIC_APP_URL}/sign/${token}`;

    return Response.json({ token, signUrl });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
