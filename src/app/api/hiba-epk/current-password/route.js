import { getCurrentQuotePdfPassword } from "@/lib/hibaQuotePassword";

export const dynamic = "force-dynamic";

export async function GET() {
  return Response.json({ password: getCurrentQuotePdfPassword() });
}
