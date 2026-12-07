import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
  Image,
} from "@react-pdf/renderer";
import path from "path";
import { getItemizedPricing } from "@/lib/pricing";
import { isHiba as isHibaEvent, getCancelTerms } from "@/lib/theme";

function getDocTitle(eventType, docType) {
  return `רוח צפת | ${eventType} — ${docType}`;
}

Font.register({
  family: "Hebrew",
  fonts: [
    {
      src: path.join(process.cwd(), "public/fonts/RubikFull-Regular.ttf"),
      fontWeight: 400,
    },
    {
      src: path.join(process.cwd(), "public/fonts/RubikFull-Bold.ttf"),
      fontWeight: 700,
    },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

function getColors(eventType) {
  if (isHibaEvent(eventType)) {
    return {
      accent: "#C4552A",
      accentLt: "#F3EDE4",
      bg: "#F3EDE4",
      stone: "#C9C1B3",
      text: "#1E1E1E",
      muted: "#5B544B",
      border: "#C9C1B3",
      headerBg: "#C4552A",
      badgeBg: "#5B544B",
      badgeTxt: "#F3EDE4",
      divider: "#C9C1B3",
    };
  }
  return {
    accent: "#2C4A7C",
    accentLt: "#eef3fa",
    bg: "#F5F0E8",
    stone: "#D4C5AD",
    text: "#2A1F14",
    muted: "#755F4D",
    border: "#adc5e5",
    headerBg: "#2C4A7C",
    badgeBg: "#2C4A7C",
    badgeTxt: "#ffffff",
    divider: "#B8860B",
  };
}

export function TourPdfDocument({
  tour,
  type = "order",
  signatureBuffer = null,
  logoBuffer = null,
  expenses = [],
  suppliers = [],
}) {
  const C = getColors(tour.event_type);
  const isOrder = type === "order";
  const isSigned = !!signatureBuffer;
  const docType =
    type === "quote"
      ? "הצעת מחיר"
      : !isOrder
        ? "פרטי חיוב"
        : isSigned
          ? "הזמנה חתומה"
          : "הזמנה";
  const title = getDocTitle(tour.event_type, docType);
  const pricing = getItemizedPricing(tour, expenses, suppliers);

  const rows = [
    { label: "שם המזמין", value: tour.client_name },
    { label: "ח.פ / מס עמותה", value: tour.client_id },
    { label: "שם איש קשר", value: tour.contact_name },
    { label: "טלפון", value: tour.contact_phone },
    { label: "מייל", value: tour.contact_email },
    { label: "תיאור משתתפים", value: tour.participants_desc },
    { label: "מספר משתתפים", value: tour.num_participants },
    { label: "אירוע", value: tour.event_type },
    { label: "הערות", value: tour.notes },
    { label: "תאריך", value: tour.date },
    { label: "שעה", value: tour.time },
    { label: "מיקום", value: tour.location },
    { label: "אופן תשלום", value: tour.payment_method },
    {
      label: 'סה"כ תשלום',
      value: tour.total_amount
        ? parseFloat(tour.total_amount).toLocaleString("he-IL") + ' ש"ח'
        : "",
    },
  ].filter(
    (r) => r.value && String(r.value).trim() !== "" && String(r.value) !== "0",
  );

  const cancelTerms = getCancelTerms(tour.event_type);

  // A signed order has the same content as an unsigned one plus the
  // signature block, and the few extra line-items a real event can carry
  // (several tastings/add-ons, a long notes field, a split payer) are
  // exactly what used to spill a near-empty second page. Rather than fix
  // one layout for one tour, scale every font size and vertical gap down
  // smoothly once the content is denser than what fits comfortably at
  // full size — tuned empirically against the longest real orders.
  const totalLines =
    rows.length +
    pricing.tastings.length +
    pricing.addOns.length +
    (isOrder ? cancelTerms.length : 0);
  const scale = totalLines > 20 ? Math.max(0.72, 20 / totalLines) : 1;
  const f = (base) => Math.round(base * scale * 10) / 10;
  const p = (base) => Math.round(base * scale);

  const s = StyleSheet.create({
    page: { fontFamily: "Hebrew", backgroundColor: "#fff", padding: 0 },
    header: {
      backgroundColor: "#ffffff",
      paddingHorizontal: 36,
      paddingVertical: 16,
      borderBottomWidth: 2,
      borderBottomColor: C.accent,
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
    },
    hLogo: { width: 110, height: 44, objectFit: "contain" },
    hTitle: {
      color: C.accent,
      fontSize: 18,
      fontWeight: 700,
      textAlign: "right",
    },
    hSub: { color: C.muted, fontSize: 9, marginTop: 3, textAlign: "right" },
    hBadge: {
      backgroundColor: C.accent,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 4,
    },
    hBadgeTxt: { color: C.badgeTxt, fontSize: 8, fontWeight: 700 },
    divBar: { height: 3, backgroundColor: C.divider },
    body: { paddingHorizontal: 36, paddingTop: p(16), paddingBottom: 56 },
    secTitle: {
      fontSize: f(10),
      fontWeight: 700,
      color: C.accent,
      marginBottom: p(6),
      paddingBottom: p(4),
      borderBottomWidth: 1.5,
      borderBottomColor: C.accentLt,
      textAlign: "right",
    },
    row: {
      flexDirection: "row-reverse",
      borderBottomWidth: 1,
      borderBottomColor: "#f1ebe0",
      paddingVertical: p(5),
    },
    rowAlt: { backgroundColor: C.bg },
    lCell: {
      width: "35%",
      fontSize: f(8),
      color: C.muted,
      textAlign: "right",
      paddingRight: 3,
    },
    vCell: {
      width: "65%",
      fontSize: f(8.5),
      color: C.text,
      fontWeight: 700,
      textAlign: "right",
    },
    finBox: {
      backgroundColor: C.accentLt,
      borderRadius: 5,
      padding: p(12),
      marginBottom: p(10),
      borderWidth: 1,
      borderColor: C.border,
    },
    fRow: {
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      marginBottom: p(4),
    },
    fLabel: { fontSize: f(8), color: C.muted, textAlign: "right" },
    fValue: { fontSize: f(8), fontWeight: 700, color: C.accent },
    infoBox: {
      borderWidth: 1,
      borderColor: C.stone,
      borderRadius: 5,
      padding: p(10),
      marginBottom: p(8),
      backgroundColor: C.bg,
    },
    iTitle: {
      fontSize: f(8),
      fontWeight: 700,
      color: C.accent,
      marginBottom: p(6),
      textAlign: "right",
    },
    iLine: {
      fontSize: f(7.5),
      color: C.muted,
      textAlign: "right",
      marginBottom: p(3),
    },
    signBox: {
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 5,
      padding: p(10),
      marginBottom: p(8),
      backgroundColor: "#f8f8f6",
    },
    signRow: {
      flexDirection: "row-reverse",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    signText: {
      fontSize: f(8),
      color: C.text,
      textAlign: "right",
      flex: 1,
      paddingLeft: 16,
      lineHeight: 1.6,
    },
    signNote: { fontSize: f(7), color: C.muted, marginTop: p(6), textAlign: "right" },
    signImg: {
      width: 130,
      height: Math.round(55 * Math.max(scale, 0.85)),
      objectFit: "contain",
      backgroundColor: "white",
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 3,
    },
    signEmpty: {
      fontSize: f(8),
      color: C.text,
      textAlign: "right",
      lineHeight: 2,
    },
    footer: {
      backgroundColor: "#ffffff",
      borderTopWidth: 1,
      borderTopColor: C.stone,
      paddingHorizontal: 36,
      paddingVertical: 10,
      flexDirection: "row-reverse",
      justifyContent: "space-between",
      alignItems: "center",
      position: "absolute",
      bottom: 0,
      left: 0,
      right: 0,
    },
    ftrTxt: { color: C.muted, fontSize: 7 },
    ftrName: { color: C.accent, fontSize: 7, fontWeight: 700 },
  });

  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <View>
            {logoBuffer && (
              <Image
                src={{ data: logoBuffer, format: "png" }}
                style={s.hLogo}
              />
            )}
            {!logoBuffer && <Text style={s.hTitle}>רוח צפת</Text>}
          </View>
          <View style={s.hBadge}>
            <Text style={s.hBadgeTxt}>{title}</Text>
          </View>
        </View>
        <View style={s.divBar} />

        <View style={s.body}>
          <Text style={s.secTitle}>פרטי ההזמנה</Text>
          <View style={{ marginBottom: 12 }}>
            {rows.map((row, idx) => (
              <View key={idx} style={[s.row, idx % 2 === 1 ? s.rowAlt : {}]}>
                <Text style={s.lCell}>{row.label}</Text>
                <Text style={s.vCell}>{String(row.value)}</Text>
              </View>
            ))}
          </View>

          <Text style={s.secTitle}>פירוט תשלום</Text>
          <View style={s.finBox}>
            <Text style={[s.fLabel, { fontWeight: 700, marginBottom: 2 }]}>
              האירוע
            </Text>
            {pricing.contentAmount > 0 && (
              <View style={s.fRow}>
                <Text style={s.fLabel}>{tour.event_type || "תוכן"}</Text>
                <Text style={s.fValue}>
                  {pricing.contentAmount.toLocaleString("he-IL")} ש"ח
                </Text>
              </View>
            )}

            {pricing.tastings.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={[s.fLabel, { fontWeight: 700, marginBottom: 2 }]}>
                  טעימות
                </Text>
                {pricing.tastings.map((a, i) => (
                  <View key={i} style={s.fRow}>
                    <Text style={s.fLabel}>
                      {a.name}
                      {a.notes ? ` (${a.notes})` : ""} — {a.unitPrice.toLocaleString("he-IL")} ש"ח לאדם × {a.quantity}
                    </Text>
                    <Text style={s.fValue}>
                      {a.amount.toLocaleString("he-IL")} ש"ח
                    </Text>
                  </View>
                ))}
                <View style={s.fRow}>
                  <Text style={[s.fLabel, { fontWeight: 700 }]}>סיכום טעימות</Text>
                  <Text style={[s.fValue, { fontWeight: 700 }]}>
                    {pricing.tastingsTotal.toLocaleString("he-IL")} ש"ח
                  </Text>
                </View>
              </View>
            )}

            {pricing.addOns.length > 0 && (
              <View style={{ marginTop: 8 }}>
                <Text style={[s.fLabel, { fontWeight: 700, marginBottom: 2 }]}>
                  תוספות
                </Text>
                {pricing.addOns.map((a, i) => (
                  <View key={i} style={s.fRow}>
                    <Text style={s.fLabel}>
                      {a.name}
                      {a.notes ? ` (${a.notes})` : ""}
                      {a.quantity > 1 ? ` — ${a.unitPrice.toLocaleString("he-IL")} ש"ח × ${a.quantity}` : ""}
                    </Text>
                    <Text style={s.fValue}>
                      {a.amount.toLocaleString("he-IL")} ש"ח
                    </Text>
                  </View>
                ))}
                <View style={s.fRow}>
                  <Text style={[s.fLabel, { fontWeight: 700 }]}>סיכום תוספות</Text>
                  <Text style={[s.fValue, { fontWeight: 700 }]}>
                    {pricing.addOnsTotal.toLocaleString("he-IL")} ש"ח
                  </Text>
                </View>
              </View>
            )}

            <View
              style={[
                s.fRow,
                {
                  marginTop: 8,
                  paddingTop: 6,
                  borderTopWidth: 1,
                  borderTopColor: C.border,
                },
              ]}
            >
              <Text style={[s.fLabel, { fontWeight: 700 }]}>סה"כ לתשלום</Text>
              <Text style={s.fValue}>
                {pricing.grandTotal.toLocaleString("he-IL")} ש"ח
              </Text>
            </View>
          </View>

          {isOrder && (
            <View style={s.infoBox}>
              <Text style={s.iTitle}>תנאי ביטול (למעט כח עליון)</Text>
              {cancelTerms.map((line, i) => (
                <Text key={i} style={s.iLine}>
                  {line}
                </Text>
              ))}
            </View>
          )}

          <View style={s.infoBox}>
            <Text style={s.iTitle}>פרטי תשלום</Text>
            <Text style={s.iLine}>עד שוטף +30</Text>
            <Text style={s.iLine}>שיק לפקודת רוח צפת</Text>
            <Text style={s.iLine}>
              העברה בנקאית - בנק מזרחי סניף 562 חשבון 129637
            </Text>
          </View>

          {isOrder && (
            <View style={s.signBox}>
              <Text style={s.iTitle}>אישור הזמנה</Text>
              {isSigned ? (
                <View style={s.signRow}>
                  <View style={{ flex: 1, paddingLeft: 16 }}>
                    <Text style={s.signText}>
                      קראתי את פרטי ההזמנה ואני מאשר/ת אותה בחתימתי
                    </Text>
                    <Text style={s.signNote}>נחתם דיגיטלית</Text>
                  </View>
                  <Image
                    src={{ data: signatureBuffer, format: "png" }}
                    style={s.signImg}
                  />
                </View>
              ) : (
                <View>
                  <Text style={s.signEmpty}>
                    קראתי את פרטי ההזמנה ואני מאשר/ת אותה בחתימתי
                  </Text>
                  <View
                    style={{
                      flexDirection: "row-reverse",
                      marginTop: 16,
                      gap: 40,
                    }}
                  >
                    <Text style={{ fontSize: 8, color: C.muted }}>
                      שם: ___________________
                    </Text>
                    <Text style={{ fontSize: 8, color: C.muted }}>
                      חתימה: ___________________
                    </Text>
                  </View>
                </View>
              )}
            </View>
          )}
        </View>

        <View style={s.footer} fixed>
          <Text style={s.ftrTxt}>miel1983@gmail.com</Text>
          <Text style={s.ftrName}>רוח צפת</Text>
        </View>
      </Page>
    </Document>
  );
}
