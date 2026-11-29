import { readCsv, writeCsv, getNextId } from "@/lib/csv";
import { requireAuth } from "@/lib/requireAuth";

export const dynamic = "force-dynamic";

// GET is intentionally public — /book and TourForm's "סוג האירוע" dropdown
// both read the "תוכן" category here as anonymous/logged-in users alike.
// Writes still require a session, checked here since middleware can't
// discriminate by HTTP method.
export async function GET() {
  try {
    const products = readCsv("products.csv");
    return Response.json(products);
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    if (!(await requireAuth(request))) {
      return Response.json({ error: "לא מאומת" }, { status: 401 });
    }
    const body = await request.json();
    if (!body.name || !body.name.trim()) {
      return Response.json({ error: "חסר שם" }, { status: 400 });
    }
    const products = readCsv("products.csv");
    const newProduct = {
      id: getNextId(products),
      name: body.name.trim(),
      category:
        body.category === "טעימות" ? "טעימות" : body.category === "תוכן" ? "תוכן" : "תוספת",
      client_price: body.client_price || "0",
      description: body.description || "",
    };
    products.push(newProduct);
    writeCsv("products.csv", products);
    return Response.json(newProduct, { status: 201 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
