import { withAuth } from "next-auth/middleware";
import { NextResponse } from "next/server";
import { HIBA_PUBLIC_HOSTS } from "@/lib/publicHosts";

// Pages a "viewer" (limited, view-only) user may never even navigate to —
// everything else under the matcher below (/tours, /tours/[id],
// /suppliers, /accounting) stays open to them read-only. See
// src/app/api/auth/[...nextauth]/route.js for how role ends up on the
// token, and src/app/api/users/route.js for how viewer accounts are made.
const VIEWER_BLOCKED_PAGES = [
  /^\/$/,
  /^\/products(\/.*)?$/,
  /^\/tours\/new\/?$/,
  /^\/tours\/[^/]+\/edit\/?$/,
  /^\/suppliers\/new\/?$/,
  /^\/users(\/.*)?$/,
];

// דומיין ציבורי נפרד (תת-דומיין בדומיין שכבר בבעלותנו, ראו
// src/lib/publicHosts.js) שמוביל ישירות לעמוד ה-EPK של היבא, בלי לחשוף
// את כתובת ה-Railway המכוערת. קורה לפני withAuth, כדי שלא יידרש login.
// rewrite (לא redirect) כדי שה-URL הציבורי יישאר נקי ("/" בלבד) - חשוב:
// עם rewrite לבדו ה-pathname שה-client רואה (usePathname) נשאר "/", לכן
// layout.js מזהה את הדומיין הציבורי בצד השרת (דרך headers()) ומעביר
// isPublicHost ל-ConditionalShell, שלא מסתמך רק על ה-pathname - אחרת הדף
// היה נעטף בטעות בסיידבר הניהול (נבדק ונצפה בפועל לפני התיקון הזה).

const authMiddleware = withAuth(
  function middleware(req) {
    const { token } = req.nextauth;
    const { pathname } = req.nextUrl;

    if (token?.role === "viewer") {
      if (pathname.startsWith("/api/")) {
        // User management is never part of a viewer's "view-only" grant,
        // not even reading who else has access.
        if (pathname.startsWith("/api/users")) {
          return NextResponse.json({ error: "אין הרשאה" }, { status: 403 });
        }
        // Everywhere else a viewer is allowed to read (GET) — any write
        // is rejected regardless of which page it was triggered from.
        if (req.method !== "GET") {
          return NextResponse.json({ error: "גישת צפייה בלבד" }, { status: 403 });
        }
      } else if (VIEWER_BLOCKED_PAGES.some((re) => re.test(pathname))) {
        return NextResponse.redirect(new URL("/tours", req.url));
      }
    }

    return NextResponse.next();
  },
  {
    secret: process.env.NEXTAUTH_SECRET,
    pages: { signIn: "/login" },
  },
);

export default function middleware(req, event) {
  const forwardedHost = req.headers.get("x-forwarded-host") || req.nextUrl.hostname;
  if (HIBA_PUBLIC_HOSTS.includes(forwardedHost) && req.nextUrl.pathname === "/") {
    return NextResponse.rewrite(new URL("/epk/hiba", req.url));
  }
  return authMiddleware(req, event);
}

export const config = {
  matcher: [
    "/",
    "/tours/:path*",
    "/suppliers/:path*",
    "/products/:path*",
    "/accounting/:path*",
    "/users/:path*",
    "/registrations/:path*",
    "/epk/hiba/review/:path*",
    "/api/registrations/:path*",
    "/api/hiba-epk/gallery-review/:path*",
    "/api/tours/:path*",
    "/api/suppliers/:path*",
    "/api/supplier-payments/:path*",
    "/api/expenses/:path*",
    "/api/accounting/:path*",
    "/api/clients/:path*",
    "/api/documents/:path*",
    "/api/transactions/:path*",
    "/api/users/:path*",
    "/api/send-email",
    "/api/bug-report",
  ],
};
