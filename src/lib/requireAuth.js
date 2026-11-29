import { getToken } from "next-auth/jwt";

// For routes that must stay reachable by anonymous visitors for GET (e.g.
// /book's dropdown reading /api/products for "תוכן" event-type options) but
// still need to block
// writes from the public — middleware's matcher can't discriminate by
// HTTP method, so the write handlers check the session directly instead.
export async function requireAuth(request) {
  const token = await getToken({ req: request, secret: process.env.NEXTAUTH_SECRET });
  return !!token;
}
