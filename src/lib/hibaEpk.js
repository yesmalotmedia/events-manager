// מקור הנתונים המרכזי לעמוד ה-EPK של היבא (src/app/epk/hiba) ולהצעת המחיר
// ב-PDF (src/components/ui/HibaEpkPdf.js + src/app/api/hiba-epk/quote-pdf).
// עדכון תוכן/מחירים/קישורים נעשה כאן בלבד - שני המקומות קוראים מאותו קובץ.
//
// מספר התמונות בגלריה (gallery-01.jpg..gallery-NN.jpg) נקבע אוטומטית בכל
// שמירה בעמוד הבחירה (src/app/epk/hiba/review) - לא לערוך את המספר הזה ידנית.
import { count as HIBA_GALLERY_COUNT } from "./hibaGalleryOrder.json";

export const HIBA_BAND = {
  name: "להקת היבַּא",
  tagline: "מוזיקת שורשים מתימן פוגשת פולק ישראלי-גלילי",
  about:
    "הִיבַּא מפגישה מוזיקת שורשים קדומה מתימן עם פולק ישראלי גלילי, גיטרות והרמוניות קוליות. על הבמה נוצר עם הקהל מפגש חי ובלתי אמצעי של געגוע, הומור עדין וגרוב סוחף. מופע שנע בין אינטימיות של בית למרחבי הנדודים, בין הקשבה לקצב ותנועה, בין שורשים להתחדשות.",
  // תמונה מהופעה במגדל דוד, ירושלים (20.12.2026).
  aboutImage: { src: "/hiba/about.jpg", alt: "להקת היבַּא בהופעה" },
  // תמונת הופעה למסך הפתיחה (אותה הופעה במגדל דוד).
  heroImage: { src: "/hiba/hero.jpg", alt: "להקת היבַּא בהופעה" },
  // סדר החברים כאן תואם את הסדר בו הם עומדים/יושבים בתמונה (מימין לשמאל).
  members: [
    { name: "עומרי זכרון", role: "תופים וכלי הקשה" },
    { name: "דן קידר", role: "קלידים" },
    { name: "מיאל מסוארי", role: "שירה, גיטרה" },
    { name: "סער יפה", role: "גיטרות והפקה מוזיקלית" },
  ],
  // גלריה אחת משותפת לכל ההופעות - הבחירה והסדר (מיקס בין המקורות) נקבעים
  // בעמוד /epk/hiba/review ונשמרים אוטומטית.
  gallery: Array.from({ length: HIBA_GALLERY_COUNT }, (_, i) => ({
    src: `/hiba/gallery/gallery-${String(i + 1).padStart(2, "0")}.jpg`,
    alt: "להקת היבַּא בהופעה",
  })),
  // הסרטון המרכזי (ראשון במערך) הוא הגרסה המלאה של "ספרי תמה" בלייב,
  // מוטמע מיוטיוב (לא רשום): https://www.youtube.com/watch?v=xrD7vM9ug4A
  // אחריו השורטים האנכיים הקצרים (מקומיים ומיוטיוב), בסדר מתחלף בין הופעות
  // כדי שלא יהיו שני שורטים מאותה הופעה צמודים.
  videos: [
    {
      youtubeId: "xrD7vM9ug4A",
      title: "ספרי תמה - לייב (גרסה מלאה)",
      poster: "/hiba/videos/sifrei-tama-live-poster.jpg",
    },
    {
      src: "/hiba/videos/sifrei-tama.mp4",
      poster: "/hiba/videos/sifrei-tama-poster.jpg",
      title: "ספרי תמה",
    },
    {
      // שורט ממוזיאון מגדל דוד, יוטיוב: https://youtube.com/shorts/8-sLb2P-x7w
      youtubeId: "8-sLb2P-x7w",
      title: "אם ננעלו + אשאל אלוהי",
      poster: "/hiba/videos/im-ninalu-poster.png",
    },
    {
      src: "/hiba/videos/ya-machiga.mp4",
      poster: "/hiba/videos/ya-machiga-poster.jpg",
      title: "יא מחיגה",
    },
    {
      // שורט ממוזיאון מגדל דוד, יוטיוב: https://youtube.com/shorts/6ywyyTZQVmI
      youtubeId: "6ywyyTZQVmI",
      title: "לא ימות מאהבה",
      poster: "/hiba/videos/lo-yamut-meahava-poster.png",
    },
  ],
};

export const HIBA_SHOWS = [
  {
    id: "ayelet-chen",
    title: "איילת חֵן – שירי אהבה מתימן",
    subtitle:
      "מופע מוזיקלי של להקת היבַּא, המפגיש את שירת יהודי תימן עם מוזיקה ישראלית עכשווית, פולק ורוק.",
    description:
      "מופע קונצרטי מלא על במה, שבו להקת היבַּא מביאה את שירי האהבה והגעגוע העתיקים של יהודי תימן אל מפגש עכשווי עם פולק ורוק ישראלי - גיטרות, קלידים, תופים והרמוניות קוליות. סט מוזיקלי הנע בין נוסטלגיה לגרוב סוחף, המתאים לאולמות, פסטיבלים וערבי תרבות.",
    image: { src: "/hiba/shows/ayelet-chen.jpg", alt: "להקת היבַּא בהופעה במגדל דוד, ירושלים" },
    price: 8000,
    priceLabel: "8,000 ₪",
    gallery: [],
    videos: [],
  },
  {
    id: "divan-israeli-temani",
    title: "דיוואן ישראלי־תימני",
    subtitle:
      "התוועדות מוזיקלית בניחוח תימני־ישראלי, עם להקת היבַּא ומועצת נביאי השירה.",
    description:
      "מפגש מוזיקלי בלתי אמצעי סביב שולחנות, המשלב שירה, נגינה, סיפורים, אלתור וג'אם־סשן, לצד מעורבות מלאה של הקהל. לא הופעה במובן המקובל, אלא התכנסות מוזיקלית חיה שבה כל אחד מהנוכחים הוא חלק בלתי נפרד מיצירת החוויה המשותפת.",
    image: { src: "/hiba/shows/divan.jpg", alt: "להקת היבַּא במופע דיוואן אינטימי" },
    price: null,
    priceLabel: "בתיאום מראש",
    gallery: [],
    videos: [],
  },
];

// הופעות קרובות לקהל הרחב (לא הצעות מחיר להזמנה) - תאריך בפורמט ISO,
// מקום, עיר (רשות), וקישור לכרטיסים (רשות - אם אין, לא מוצג כפתור).
// למלא כאן כשיש הופעה קרובה; הרשימה ריקה כברירת מחדל.
export const HIBA_UPCOMING_SHOWS = [
  // { date: "2027-02-10", venue: "היכל התרבות", city: "תל אביב", ticketUrl: "https://..." },
];

export const HIBA_NOTES = {
  // כל שורה מוצגת בנפרד (גם באתר וגם ב-PDF).
  soundSystemNote: [
    "המחירים אינם כוללים מע\"מ.",
    "הגברה ותאורה ניתן לתאם בעלות נפרדת, בהתאם לפרטי ההופעה.",
  ],
  // שם הצלם לקרדיט - טרם סוכם.
  photoCredit: "",
};

export const HIBA_CONTACT = {
  whatsapp: "972525221018",
  email: "miel1983@gmail.com",
};

// הופך מספר בינלאומי ("9725...") לתצוגה ישראלית מקומית ("052-...-....").
export function formatIsraeliPhone(intl) {
  if (!intl) return intl;
  const digits = intl.replace(/^972/, "0");
  return `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`;
}
