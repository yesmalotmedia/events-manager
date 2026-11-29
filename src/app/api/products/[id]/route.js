import { readCsv, writeCsv } from "@/lib/csv";
import { requireAuth } from "@/lib/requireAuth";

export async function PUT(request, { params }) {
  try {
    if (!(await requireAuth(request))) {
      return Response.json({ error: "לא מאומת" }, { status: 401 });
    }
    const body = await request.json();
    const products = readCsv("products.csv");
    const idx = products.findIndex((p) => p.id === params.id);
    if (idx === -1) return Response.json({ error: "לא נמצא" }, { status: 404 });
    products[idx] = {
      ...products[idx],
      name: body.name ?? products[idx].name,
      category:
        body.category === "טעימות" || body.category === "תוספת" || body.category === "תוכן"
          ? body.category
          : products[idx].category,
      client_price: body.client_price ?? products[idx].client_price,
      description: body.description ?? products[idx].description,
    };
    writeCsv("products.csv", products);
    return Response.json(products[idx]);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    if (!(await requireAuth(request))) {
      return Response.json({ error: "לא מאומת" }, { status: 401 });
    }
    const products = readCsv("products.csv");
    writeCsv("products.csv", products.filter((p) => p.id !== params.id));
    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
