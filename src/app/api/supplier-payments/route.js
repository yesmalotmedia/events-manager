import { readCsv, writeCsv, getNextId } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const supplierId = searchParams.get("supplier_id");
    let payments = readCsv("supplier_payments.csv");
    if (supplierId) payments = payments.filter((p) => p.supplier_id === supplierId);
    return Response.json(payments.sort((a, b) => b.id - a.id));
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    if (!body.supplier_id || !body.amount) {
      return Response.json({ error: "חסרים פרטים" }, { status: 400 });
    }
    const payments = readCsv("supplier_payments.csv");
    const newPayment = {
      id: getNextId(payments),
      supplier_id: body.supplier_id,
      date: body.date || new Date().toLocaleDateString("he-IL"),
      amount: body.amount,
      note: body.note || "",
      created_at: new Date().toISOString(),
    };
    payments.push(newPayment);
    writeCsv("supplier_payments.csv", payments);
    return Response.json(newPayment, { status: 201 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
