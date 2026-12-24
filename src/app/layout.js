import { headers } from "next/headers";
import "./globals.css";
import Providers from "@/components/ui/Providers";
import ConditionalShell from "@/components/ui/ConditionalShell";
import { HIBA_PUBLIC_HOSTS } from "@/lib/publicHosts";

export const metadata = {
  title: "מיאל | ניהול סיורים והופעות",
};

export default function RootLayout({ children }) {
  // נקרא בצד השרת (לא ב-ConditionalShell עצמו) כדי שהתוצאה תהיה זהה
  // כבר ב-render הראשון מהשרת - אם היינו מסתמכים על window.location בצד
  // הלקוח בלבד, היה "הבהוב" של מעטפת הניהול לפני שהרנדר הנכון מתעדכן.
  const host = headers().get("x-forwarded-host") || headers().get("host") || "";
  const isPublicHost = HIBA_PUBLIC_HOSTS.includes(host);

  return (
    <html lang="he" dir="rtl">
      <body>
        <Providers>
          <ConditionalShell isPublicHost={isPublicHost}>{children}</ConditionalShell>
        </Providers>
      </body>
    </html>
  );
}
