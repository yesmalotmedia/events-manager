import { readCsv, writeCsv } from "@/lib/csv";
import { requireAuth } from "@/lib/requireAuth";

export async function DELETE(request, { params }) {
  if (!(await requireAuth(request))) {
    return Response.json({ error: "לא מאומת" }, { status: 401 });
  }
  try {
    const defaults = readCsv("product_defaults.csv");
    writeCsv(
      "product_defaults.csv",
      defaults.filter((d) => d.id !== params.defaultId),
    );
    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
