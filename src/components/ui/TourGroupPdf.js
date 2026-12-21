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
import { isHiba as isHibaEvent, getCancelTerms } from "@/lib/theme";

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
    badgeBg: "#2C4A7C",
    badgeTxt: "#ffffff",
    divider: "#B8860B",
  };
}

// One combined order document covering several tours of the same client
// (e.g. a recurring series booked as separate events in the system) — a
// single signature here approves all of them at once. Each tour listed
// keeps its own date/amount; nothing here touches how that tour is priced,
// billed, or reported individually elsewhere in the app.
export function TourGroupPdfDocument({
  tours,
  signatureBuffer = null,
  logoBuffer = null,
}) {
  const first = tours[0];
  const C = getColors(first.event_type);
  const isSigned = !!signatureBuffer;
  const docType = isSigned ? "הזמנה מרוכזת חתומה" : "הזמנה מרוכזת";
  const title = `רוח צפת | ${docType} — ${tours.length} אירועים`;
  const grandTotal = tours.reduce(
    (s, t) => s + (parseFloat(t.total_amount) || 0),
    0,
  );
  const cancelTerms = getCancelTerms(first.event_type);

  const clientRows = [
    { label: "שם המזמין", value: first.client_name },
    { label: "ח.פ / מס עמותה", value: first.client_id },
    { label: "שם איש קשר", value: first.contact_name },
    { label: "טלפון", value: first.contact_phone },
    { label: "מייל", value: first.contact_email },
  ].filter((r) => r.value && String(r.value).trim() !== "");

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
    hTitle: { color: C.accent, fontSize: 18, fontWeight: 700, textAlign: "right" },
    hBadge: {
      backgroundColor: C.accent,
      paddingHorizontal: 10,
      paddingVertical: 5,
      borderRadius: 4,
    },
    hBadgeTxt: { color: C.badgeTxt, fontSize: 8, fontWeight: 700 },
    divBar: { height: 3, backgroundColor: C.divider },
    body: { paddingHorizontal: 36, paddingTop: 16, paddingBottom: 56 },
    secTitle: {
      fontSize: 10,
      fontWeight: 700,
      color: C.accent,
      marginBottom: 6,
      paddingBottom: 4,
      borderBottomWidth: 1.5,
      borderBottomColor: C.accentLt,
      textAlign: "right",
    },
    row: {
      flexDirection: "row-reverse",
      borderBottomWidth: 1,
      borderBottomColor: "#f1ebe0",
      paddingVertical: 5,
    },
    rowAlt: { backgroundColor: C.bg },
    lCell: { width: "35%", fontSize: 8, color: C.muted, textAlign: "right", paddingRight: 3 },
    vCell: { width: "65%", fontSize: 8.5, color: C.text, fontWeight: 700, textAlign: "right" },
    tHead: {
      flexDirection: "row-reverse",
      backgroundColor: C.accent,
      paddingVertical: 6,
      paddingHorizontal: 6,
    },
    tHeadTxt: { color: "#fff", fontSize: 8, fontWeight: 700 },
    tRow: {
      flexDirection: "row-reverse",
      borderBottomWidth: 1,
      borderBottomColor: "#f1ebe0",
      paddingVertical: 6,
      paddingHorizontal: 6,
    },
    tCellDate: { width: "30%", fontSize: 8, color: C.text, textAlign: "right" },
    tCellType: { width: "40%", fontSize: 8, color: C.text, textAlign: "right" },
    tCellAmount: { width: "30%", fontSize: 8, color: C.accent, fontWeight: 700, textAlign: "right" },
    finBox: {
      backgroundColor: C.accentLt,
      borderRadius: 5,
      padding: 12,
      marginTop: 10,
      marginBottom: 10,
      borderWidth: 1,
      borderColor: C.border,
    },
    fRow: { flexDirection: "row-reverse", justifyContent: "space-between" },
    fLabel: { fontSize: 9, color: C.muted, fontWeight: 700, textAlign: "right" },
    fValue: { fontSize: 11, fontWeight: 700, color: C.accent },
    infoBox: {
      borderWidth: 1,
      borderColor: C.stone,
      borderRadius: 5,
      padding: 10,
      marginBottom: 8,
      backgroundColor: C.bg,
    },
    iTitle: { fontSize: 8, fontWeight: 700, color: C.accent, marginBottom: 6, textAlign: "right" },
    iLine: { fontSize: 7.5, color: C.muted, textAlign: "right", marginBottom: 3 },
    signBox: {
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 5,
      padding: 10,
      marginBottom: 8,
      backgroundColor: "#f8f8f6",
    },
    signRow: { flexDirection: "row-reverse", alignItems: "flex-start", justifyContent: "space-between" },
    signText: { fontSize: 8, color: C.text, textAlign: "right", flex: 1, paddingLeft: 16, lineHeight: 1.6 },
    signNote: { fontSize: 7, color: C.muted, marginTop: 6, textAlign: "right" },
    signImg: {
      width: 130,
      height: 55,
      objectFit: "contain",
      backgroundColor: "white",
      borderWidth: 1,
      borderColor: C.border,
      borderRadius: 3,
    },
    signEmpty: { fontSize: 8, color: C.text, textAlign: "right", lineHeight: 2 },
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
            {logoBuffer && <Image src={{ data: logoBuffer, format: "png" }} style={s.hLogo} />}
            {!logoBuffer && <Text style={s.hTitle}>רוח צפת</Text>}
          </View>
          <View style={s.hBadge}>
            <Text style={s.hBadgeTxt}>{title}</Text>
          </View>
        </View>
        <View style={s.divBar} />

        <View style={s.body}>
          <Text style={s.secTitle}>פרטי המזמין</Text>
          <View style={{ marginBottom: 12 }}>
            {clientRows.map((row, idx) => (
              <View key={idx} style={[s.row, idx % 2 === 1 ? s.rowAlt : {}]}>
                <Text style={s.lCell}>{row.label}</Text>
                <Text style={s.vCell}>{String(row.value)}</Text>
              </View>
            ))}
          </View>

          <Text style={s.secTitle}>האירועים ({tours.length})</Text>
          <View style={s.tHead}>
            <Text style={s.tCellDate}>תאריך ושעה</Text>
            <Text style={s.tCellType}>אירוע</Text>
            <Text style={s.tCellAmount}>סכום</Text>
          </View>
          {tours.map((t, i) => (
            <View key={t.id} style={[s.tRow, i % 2 === 1 ? s.rowAlt : {}]}>
              <Text style={s.tCellDate}>{t.date}{t.time ? ` ${t.time}` : ""}</Text>
              <Text style={s.tCellType}>{t.event_type}</Text>
              <Text style={s.tCellAmount}>
                {t.total_amount ? `${parseFloat(t.total_amount).toLocaleString("he-IL")} ש"ח` : "—"}
              </Text>
            </View>
          ))}

          <View style={s.finBox}>
            <View style={s.fRow}>
              <Text style={s.fLabel}>סה"כ לתשלום ({tours.length} אירועים)</Text>
              <Text style={s.fValue}>{grandTotal.toLocaleString("he-IL")} ש"ח</Text>
            </View>
          </View>

          <View style={s.infoBox}>
            <Text style={s.iTitle}>תנאי ביטול (למעט כח עליון, לכל אירוע בנפרד)</Text>
            {cancelTerms.map((line, i) => (
              <Text key={i} style={s.iLine}>{line}</Text>
            ))}
          </View>

          <View style={s.infoBox}>
            <Text style={s.iTitle}>פרטי תשלום</Text>
            <Text style={s.iLine}>עד שוטף +30</Text>
            <Text style={s.iLine}>שיק לפקודת רוח צפת</Text>
            <Text style={s.iLine}>העברה בנקאית - בנק מזרחי סניף 562 חשבון 129637</Text>
          </View>

          <View style={s.signBox}>
            <Text style={s.iTitle}>אישור הזמנה מרוכזת ({tours.length} אירועים)</Text>
            {isSigned ? (
              <View style={s.signRow}>
                <View style={{ flex: 1, paddingLeft: 16 }}>
                  <Text style={s.signText}>
                    קראתי את פרטי כל האירועים לעיל ואני מאשר/ת אותם בחתימתי
                  </Text>
                  <Text style={s.signNote}>נחתם דיגיטלית</Text>
                </View>
                <Image src={{ data: signatureBuffer, format: "png" }} style={s.signImg} />
              </View>
            ) : (
              <View>
                <Text style={s.signEmpty}>
                  קראתי את פרטי כל האירועים לעיל ואני מאשר/ת אותם בחתימתי
                </Text>
                <View style={{ flexDirection: "row-reverse", marginTop: 16, gap: 40 }}>
                  <Text style={{ fontSize: 8, color: C.muted }}>שם: ___________________</Text>
                  <Text style={{ fontSize: 8, color: C.muted }}>חתימה: ___________________</Text>
                </View>
              </View>
            )}
          </View>
        </View>

        <View style={s.footer} fixed>
          <Text style={s.ftrTxt}>miel1983@gmail.com</Text>
          <Text style={s.ftrName}>רוח צפת</Text>
        </View>
      </Page>
    </Document>
  );
}
