import { Document, Page, Text, View, Image, StyleSheet, Font } from "@react-pdf/renderer";
import path from "path";
import fs from "fs";
import { HIBA_THEME } from "@/lib/theme";
import { formatIsraeliPhone } from "@/lib/hibaEpk";

// @react-pdf/image מפרש src מחרוזת דרך url.parse הישן, שמפרש נתיב Windows
// כמו "C:\Users\..." (או אפילו "file:///C:/...") לא נכון (ה-"C:" מתפרש
// כסכמת פרוטוקול, או שהנתיב מוכפל) ונכשל בשקט בלי לזרוק שגיאה. קריאת
// הקובץ ישירות ל-Buffer עוקפת את כל הפענוח הזה.
const hibaNameImgSrc = fs.readFileSync(path.join(process.cwd(), "public/hiba/pdf/hiba-name.png"));
// אותה בעיה בדיוק עם הניקוד (צירי) במילה "חֵן" בכותרת המופע "איילת חֵן" -
// גם כאן הפתרון הוא תמונה שצולמה מרינדור דפדפן אמיתי.
const ayeletChenTitleImgSrc = fs.readFileSync(
  path.join(process.cwd(), "public/hiba/pdf/ayelet-chen-title.png")
);

Font.register({
  family: "Hebrew",
  fonts: [
    { src: path.join(process.cwd(), "public/fonts/RubikFull-Regular.ttf"), fontWeight: 400 },
    { src: path.join(process.cwd(), "public/fonts/RubikFull-Bold.ttf"), fontWeight: 700 },
  ],
});
Font.registerHyphenationCallback((word) => [word]);

// הוספת RLM לפני נקודות סיום נבדקה ונזנחה: react-pdf/pdfkit מגיב לתו הנוסף
// הזה בצורה לא צפויה ומשמיט אותיות אחרות באותה שורה (למשל "מ" מ"מופע" ו-"ל"
// מ"להקת" נעלמו בבדיקה). הפתרון האמיתי היה הוספת direction: "rtl" לסגנונות
// (למטה) - בלעדיו react-pdf מניח כיווניות LTR ברמת אלגוריתם ה-bidi.

const C = {
  accent: HIBA_THEME.accent,
  accentLt: HIBA_THEME.bg,
  bg: HIBA_THEME.bg,
  stone: HIBA_THEME.stone,
  text: HIBA_THEME.text,
  muted: HIBA_THEME.textMuted,
};

const s = StyleSheet.create({
  page: { fontFamily: "Hebrew", backgroundColor: "#fff", padding: 0 },
  header: {
    backgroundColor: C.accent,
    paddingHorizontal: 40,
    paddingVertical: 28,
  },
  hName: { color: "#fff", fontSize: 30, fontWeight: 700, textAlign: "right" },
  // ל-react-pdf/pdfkit אין shaping אמיתי של GPOS לעברית, אז סימני הניקוד
  // (דגש+פתח) של "היבַּא" לא מתמרכזים נכון מעל/מתחת לבי"ת כשמרנדרים כטקסט.
  // לכן שם הלהקה בכותרת הוא תמונה (public/hiba/pdf/hiba-name.png) שצולמה
  // מרינדור דפדפן רגיל (shaping תקין) באותו גופן, משקל וצבעי רקע/טקסט.
  hNameImg: { width: 196.2, height: 40.15, alignSelf: "flex-end" },
  hTagline: { color: "#ffffffcc", fontSize: 11, marginTop: 6, textAlign: "right", direction: "rtl" },
  hDocType: { color: "#ffffffcc", fontSize: 10, marginTop: 14, textAlign: "right", direction: "rtl" },
  body: { paddingHorizontal: 40, paddingTop: 20, paddingBottom: 60 },
  // direction: "rtl" הוא קריטי - בלעדיו react-pdf מניח כיווניות LTR בברירת
  // מחדל (textAlign קובע רק יישור חזותי, לא את אלגוריתם ה-bidi), ואז סימני
  // פיסוק ניטרליים כמו נקודה בסוף משפט "נופלים" לצד הלא נכון.
  about: { fontSize: 10, color: C.muted, textAlign: "right", direction: "rtl", lineHeight: 1.5, marginBottom: 20 },
  showBlock: {
    borderWidth: 1,
    borderColor: C.stone,
    borderRadius: 6,
    padding: 16,
    marginBottom: 14,
  },
  showTitle: { fontSize: 15, fontWeight: 700, color: C.accent, textAlign: "right", direction: "rtl" },
  showTitleImg: { height: 15, width: 179.5, alignSelf: "flex-end" },
  showSubtitle: { fontSize: 9.5, color: C.text, marginTop: 6, textAlign: "right", direction: "rtl", lineHeight: 1.4 },
  showDesc: { fontSize: 9, color: C.muted, marginTop: 8, textAlign: "right", direction: "rtl", lineHeight: 1.5 },
  priceRow: {
    flexDirection: "row-reverse",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: C.accentLt,
  },
  priceLabel: { fontSize: 9, color: C.muted },
  priceValue: { fontSize: 16, fontWeight: 700, color: C.accent },
  note: { fontSize: 8.5, color: C.muted, textAlign: "right", direction: "rtl", marginTop: 6 },
  footer: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: C.bg,
    paddingHorizontal: 40,
    paddingVertical: 14,
    alignItems: "flex-end",
  },
  // direction: "rtl" לא בשימוש כאן בכוונה: כש-react-pdf מרנדר View עם
  // fixed (כמו הפוטר), direction: "rtl" על הטקסט שבתוכו גורם לו להיעלם
  // לגמרי בלי שגיאה - זהו באג ספציפי בשילוב הזה. הטקסט כאן (מספר טלפון)
  // לא סובל מבעיית הנקודה הסוגרת ממילא, אז זה לא נדרש.
  footerTxt: { fontSize: 9, color: C.muted },
});

export function HibaEpkPdfDocument({ band, shows, notes, contact }) {
  return (
    <Document>
      <Page size="A4" style={s.page}>
        <View style={s.header}>
          <Image style={s.hNameImg} src={hibaNameImgSrc} />
          <Text style={s.hTagline}>{band.tagline}</Text>
          <Text style={s.hDocType}>הצעת מחיר</Text>
        </View>

        <View style={s.body}>
          {band.about ? <Text style={s.about}>{band.about}</Text> : null}

          {shows.map((show) => (
            <View key={show.id} style={s.showBlock} wrap={false}>
              {show.id === "ayelet-chen" ? (
                <Image style={s.showTitleImg} src={ayeletChenTitleImgSrc} />
              ) : (
                <Text style={s.showTitle}>{show.title}</Text>
              )}
              <Text style={s.showSubtitle}>{show.subtitle}</Text>
              {show.description ? <Text style={s.showDesc}>{show.description}</Text> : null}
              <View style={s.priceRow}>
                <Text style={s.priceLabel}>עלות המופע</Text>
                <Text style={s.priceValue}>{show.priceLabel}</Text>
              </View>
            </View>
          ))}

          {notes?.soundSystemNote?.map((line, i) => (
            <Text key={i} style={s.note}>
              {line}
            </Text>
          ))}
          {notes?.photoCredit ? (
            <Text style={s.note}>צילום: {notes.photoCredit}</Text>
          ) : null}
        </View>

        <View style={s.footer} fixed>
          {contact?.whatsapp && (
            <Text style={s.footerTxt}>ליצירת קשר: {formatIsraeliPhone(contact.whatsapp)}</Text>
          )}
        </View>
      </Page>
    </Document>
  );
}
