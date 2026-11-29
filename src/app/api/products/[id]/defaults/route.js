import { readCsv, writeCsv, getNextId } from "@/lib/csv";
import { requireAuth } from "@/lib/requireAuth";

// Default suppliers for a product (e.g. היבא's usual 2 musicians, קפה ומאפה's
// bakery + dairy supplier) — a template cloned into a tour's cost lines the
// moment the product is added there (see TourForm.js / tours/[id]/page.js),
// so they don't need to be re-entered by hand every time. Editing the
// template afterward never touches tours that already cloned from it.

export async function GET(request, { params }) {
  if (!(await requireAuth(request))) {
    return Response.json({ error: "לא מאומת" }, { status: 401 });
  }
  try {
    const defaults = readCsv("product_defaults.csv").filter(
      (d) => d.product_id === params.id,
    );
    return Response.json(defaults);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  if (!(await requireAuth(request))) {
    return Response.json({ error: "לא מאומת" }, { status: 401 });
  }
  try {
    const body = await request.json();
    if (!body.supplier_id) {
      return Response.json({ error: "חסר ספק" }, { status: 400 });
    }
    const defaults = readCsv("product_defaults.csv");
    const newDefault = {
      id: getNextId(defaults),
      product_id: params.id,
      supplier_id: body.supplier_id,
      supplier_name: body.supplier_name || "",
      quantity: body.quantity || "1",
      my_cost: body.my_cost || "0",
      notes: body.notes || "",
    };
    defaults.push(newDefault);
    writeCsv("product_defaults.csv", defaults);
    return Response.json(newDefault, { status: 201 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
