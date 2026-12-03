import { getToken } from "next-auth/jwt";
import bcrypt from "bcryptjs";
import { readCsv, writeCsv, getNextId } from "@/lib/csv";

export const dynamic = "force-dynamic";

// Managing limited (view-only) accounts — middleware.js already blocks
// role:"viewer" from every /api/users call, so reaching here at all means
// the caller is the primary admin. password_hash is never returned.
async function requireAdmin(request) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  return token?.role === "admin";
}

function publicUser(u) {
  return { id: u.id, email: u.email, name: u.name, role: u.role, created_at: u.created_at };
}

export async function GET(request) {
  if (!(await requireAdmin(request))) {
    return Response.json({ error: "אין הרשאה" }, { status: 403 });
  }
  try {
    const users = readCsv("users.csv");
    return Response.json(users.map(publicUser));
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}

export async function POST(request) {
  if (!(await requireAdmin(request))) {
    return Response.json({ error: "אין הרשאה" }, { status: 403 });
  }
  try {
    const body = await request.json();
    if (!body.email || !body.password) {
      return Response.json({ error: "חסר מייל או סיסמה" }, { status: 400 });
    }
    const email = body.email.trim().toLowerCase();
    const users = readCsv("users.csv");
    if (users.some((u) => u.email.toLowerCase() === email)) {
      return Response.json({ error: "משתמש עם המייל הזה כבר קיים" }, { status: 400 });
    }
    const newUser = {
      id: getNextId(users),
      email,
      password_hash: bcrypt.hashSync(body.password, 10),
      name: body.name || "",
      role: "viewer", // the only role created here — admin stays the one hardcoded account
      created_at: new Date().toISOString(),
    };
    users.push(newUser);
    writeCsv("users.csv", users);
    return Response.json(publicUser(newUser), { status: 201 });
  } catch (e) {
    return Response.json({ error: e.message }, { status: 500 });
  }
}
