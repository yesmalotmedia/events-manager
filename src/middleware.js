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
//
// בכוונה: שום קשר גלוי בין מערכת הניהול לדף היבא בשני הכיוונים.
// 1) בדומיין hiba.thestreetspirit.com - שום נתיב ניהול (login/tours/
//    accounting/וכו') לא נגיש בכלל, מחזיר 404 גנרי.
// 2) בדומיין הניהול (Railway) - דף ה-EPK הציבורי וה-PDF שלו לא נגישים
//    יותר משם, כדי שאף אחד לא יגלה דרך הדומיין הזה שיש קשר ללהקת היבא.
const HIBA_PUBLIC_PAGE_PATHS = ["/epk/hiba", "/api/hiba-epk/quote-pdf"];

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
  const isHibaHost = HIBA_PUBLIC_HOSTS.includes(forwardedHost);
  const { pathname } = req.nextUrl;

  if (isHibaHost) {
    if (pathname === "/") {
      return NextResponse.rewrite(new URL("/epk/hiba", req.url));
    }
    if (HIBA_PUBLIC_PAGE_PATHS.includes(pathname)) {
      return NextResponse.next();
    }
    // כל נתיב אחר שה-middleware הזה בכלל רואה (לפי ה-matcher למטה) שייך
    // למערכת הניהול - לא לדף היבא. 404 גנרי, בלי login/redirect שיחשוף
    // שיש כאן בכלל מערכת ניהול.
    return new NextResponse(null, { status: 404 });
  }

  // בדומיין הניהול: דף ה-EPK הציבורי וה-PDF שלו עברו לגמרי לדומיין
  // hiba.thestreetspirit.com - לא נגישים יותר מכאן.
  if (HIBA_PUBLIC_PAGE_PATHS.includes(pathname)) {
    return new NextResponse(null, { status: 404 });
  }

  if (pathname === "/login") {
    // תמיד נגיש בלי בדיקת auth (אחרת redirect-loop אל עצמו) - בדיוק
    // כמו לפני שהוספנו אותו ל-matcher (כדי שהבדיקה למעלה תוכל לחסום
    // אותו בדומיין הציבורי).
    return NextResponse.next();
  }

  return authMiddleware(req, event);
}

export const config = {
  matcher: [
    "/",
    "/login",
    "/epk/hiba",
    "/api/hiba-epk/quote-pdf",
    "/tours/:path*",
    "/suppliers/:path*",
    "/products/:path*",
    "/accounting/:path*",
    "/users/:path*",
    "/registrations/:path*",
    "/epk/hiba/review/:path*",
    "/api/registrations/:path*",
    "/api/hiba-epk/gallery-review/:path*",
    "/api/hiba-epk/current-password",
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
