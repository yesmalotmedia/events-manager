import { readCsv, writeCsv } from "@/lib/csv";

export async function DELETE(request, { params }) {
  try {
    const payments = readCsv("supplier_payments.csv");
    writeCsv(
      "supplier_payments.csv",
      payments.filter((p) => p.id !== params.id),
    );
    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
