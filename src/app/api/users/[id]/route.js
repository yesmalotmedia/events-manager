import { getToken } from "next-auth/jwt";
import { readCsv, writeCsv } from "@/lib/csv";

export const dynamic = "force-dynamic";

async function requireAdmin(request) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  return token?.role === "admin";
}

export async function DELETE(request, { params }) {
  if (!(await requireAdmin(request))) {
    return Response.json({ error: "אין הרשאה" }, { status: 403 });
  }
  try {
    const users = readCsv("users.csv");
    writeCsv("users.csv", users.filter((u) => u.id !== params.id));
    return Response.json({ success: true });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
