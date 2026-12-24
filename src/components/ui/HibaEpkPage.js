"use client";
import { useState, useRef, useCallback, useEffect } from "react";
import { HIBA_THEME } from "@/lib/theme";
import { HIBA_BAND, HIBA_SHOWS, HIBA_CONTACT, HIBA_UPCOMING_SHOWS } from "@/lib/hibaEpk";

const theme = HIBA_THEME;

function formatHebrewShowDate(isoDate) {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString("he-IL", { day: "numeric", month: "long", year: "numeric" });
}

// טוען את YouTube IFrame Player API פעם אחת (נדרש כדי לדעת מתי שורט ביוטיוב
// באמת מתנגן/נעצר, ולא רק "נלחץ עליו").
let ytApiPromise = null;
function loadYouTubeApi() {
  if (typeof window === "undefined") return Promise.resolve(null);
  if (window.YT && window.YT.Player) return Promise.resolve(window.YT);
  if (!ytApiPromise) {
    ytApiPromise = new Promise((resolve) => {
      const prevReady = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevReady?.();
        resolve(window.YT);
      };
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.head.appendChild(tag);
    });
  }
  return ytApiPromise;
}

// טשטוש קל קבוע על כל תמונת כיסוי (לא קשור למצב של סרטונים אחרים) - כפתור
// הפליי והכותרת תמיד נשארים חדים מעליו, כי הם שכבה נפרדת מעל התמונה.
const POSTER_BLUR_STYLE = { filter: "blur(2.5px) brightness(0.88)" };

function PlaceholderTile({ label, icon, className = "aspect-[4/3]", dark = false }) {
  return (
    <div
      className={`${className} rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-2 text-center px-3`}
      style={
        dark
          ? { borderColor: "rgba(255,255,255,0.25)", background: "rgba(255,255,255,0.05)", color: theme.darkTextMuted }
          : { borderColor: theme.stone, background: theme.bgLight, color: theme.textMuted }
      }
    >
      <div className="text-3xl">{icon}</div>
      <div className="text-xs">{label}</div>
    </div>
  );
}

// עטיפה נפרדת מהכפתור עצמו, מכוונת כוונה חשובה:
// 1) מרכוז עם flex (inset-x-0 + justify-center) ולא עם left-1/2 +
//    translate-x - טרנספורם בשילוב עם animate-bounce (שגם הוא מפעיל
//    transform על כל פריים) "דורס" את ה-translateX ומבטל את המרכוז, מה
//    שגרם לסמן להיראות קצת ימינה ממרכז התוכן (נבדק ונמדד בפועל).
// 2) sticky ולא absolute - בסקשן שגובה התוכן שלו עולה על מסך אחד (למשל
//    "וידאו"/"גלריה"), עם absolute הסמן תקוע בתחתית הסקשן הארוך ולא
//    נראה אחרי scrollIntoView לראש הסקשן; עם sticky הוא נשאר צמוד לתחתית
//    המסך כל עוד הסקשן (ה-containing block שלו) עדיין בתצוגה.
function ScrollToNextButton({ targetId, dark = false }) {
  return (
    <div className="sticky bottom-6 inset-x-0 z-10 flex justify-center pointer-events-none">
      <button
        type="button"
        onClick={() => document.getElementById(targetId)?.scrollIntoView({ behavior: "smooth", block: "start" })}
        aria-label="גלילה לתוכן הבא"
        className="pointer-events-auto flex items-center justify-center transition animate-bounce"
        style={{ color: dark ? "rgba(255,255,255,0.6)" : theme.textMuted }}
      >
        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
    </div>
  );
}

// במחשב כל סקשן הוא לפחות גובה מסך מלא (sm:min-h-screen) - אם התוכן קצר
// הוא ממורכז יפה בתוך מסך אחד, ואם התוכן ארוך יותר הסקשן פשוט גדל וממשיך
// בגלילה רגילה של הדף (בלי גלילה פנימית נעולה, שגרמה לתוכן "להיתקע"/
// להיחתך כשהתוכן עצמו ארוך מגובה מסך אחד). בנייד הסקשנים זורמים לגמרי
// לפי גובה התוכן עצמו.
function FullScreenSection({ id, background, align = "start", dark = false, nextId, children }) {
  return (
    <section id={id} className="relative sm:min-h-screen" style={background ? { background } : undefined}>
      <div
        className={`sm:min-h-screen flex flex-col items-center ${
          align === "center" ? "sm:justify-center" : "sm:justify-start"
        } justify-start px-6 py-14 sm:py-16 text-center`}
      >
        <div className="max-w-4xl w-full mx-auto">{children}</div>
      </div>
      {nextId && <ScrollToNextButton targetId={nextId} dark={dark} />}
    </section>
  );
}

function GallerySection({ images, placeholderCount = 6, onOpen }) {
  if (!images || images.length === 0) {
    return (
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        {Array.from({ length: placeholderCount }).map((_, i) => (
          <PlaceholderTile key={i} icon="🖼️" label="תמונה תתווסף" />
        ))}
      </div>
    );
  }
  return (
    <>
      <style>{`
        .hiba-gallery-grid img { transition: filter 0.35s ease, transform 0.35s ease; }
        .hiba-gallery-grid button { transition: box-shadow 0.35s ease; }
        .hiba-gallery-grid:has(button:hover) button:not(:hover) img {
          filter: blur(3px) brightness(0.65);
        }
        .hiba-gallery-grid button:hover img {
          transform: scale(1.1);
        }
        .hiba-gallery-grid button:hover {
          box-shadow: 0 12px 28px rgba(0,0,0,0.35);
        }
      `}</style>
      <div className="hiba-gallery-grid grid grid-cols-2 sm:grid-cols-3 gap-3">
        {/* בנייד (רשת 2 טורים) מספר אי-זוגי של תמונות משאיר שורה אחרונה לא
            סימטרית עם תמונה בודדת - לכן במקרה כזה מורידים בנייד תמונה אחת
            (הראשונה, שבגלל ה-RTL יושבת למעלה-ימין). במספר זוגי (כמו 20)
            זה לא נדרש - כל התמונות מתחלקות נקי גם בנייד. */}
        {images.map((img, i) => (
          <button
            key={i}
            onClick={() => onOpen(img)}
            className={`aspect-[4/3] rounded-xl overflow-hidden focus:outline-none ${
              i === 0 && images.length % 2 !== 0 ? "hidden sm:block" : ""
            }`}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={img.src} alt={img.alt || ""} className="w-full h-full object-cover" />
          </button>
        ))}
      </div>
    </>
  );
}

// נגן יוטיוב: מרנדר <iframe> רגיל (לא דרך ה-API) עם autoplay בתוך ה-src שלו,
// כדי שההפעלה תקרה באותה נקודה סינכרונית של לחיצת המשתמש - אם יוצרים את
// הנגן דרך YT.Player בצורה א-סינכרונית (אחרי שה-API נטען), הדפדפן כבר לא
// מזהה "ג'סטורה" של המשתמש וחוסם/עוצר אוטומטית ניגון עם קול כעבור רגע.
// לאחר שה-iframe כבר קיים (עם enablejsapi=1 ב-src), מתחברים אליו עם
// YT.Player כדי לקבל אירועי play/pause אמיתיים - בלי ליצור/להחליף אלמנט
// חדש, כך שגם אין קונפליקט עם React ב-unmount.
function YouTubePlayerBox({ youtubeId, onReady }) {
  const iframeRef = useRef(null);
  const playerRef = useRef(null);
  const origin = typeof window !== "undefined" ? window.location.origin : "";

  useEffect(() => {
    let destroyed = false;
    loadYouTubeApi().then((YT) => {
      if (destroyed || !YT || !iframeRef.current) return;
      playerRef.current = new YT.Player(iframeRef.current, {
        events: {
          onReady: () => onReady(playerRef.current, YT),
        },
      });
    });
    return () => {
      destroyed = true;
      // לא קוראים destroy() - ה-iframe הוא אלמנט React רגיל, וה-API רק
      // התחבר אליו ולא יצר אותו, אז React עצמו מסיר אותו ב-unmount כרגיל.
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [youtubeId]);

  return (
    <iframe
      ref={iframeRef}
      className="w-full h-full"
      src={`https://www.youtube.com/embed/${youtubeId}?autoplay=1&controls=0&rel=0&modestbranding=1&iv_load_policy=3&playsinline=1&enablejsapi=1&origin=${encodeURIComponent(origin)}`}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      allowFullScreen
    />
  );
}

// סרגל שליטה מינימלי ואחיד (יוטיוב ומקומי כאחד): כפתור עצירה + פס התקדמות
// הניתן לגרירה - בלי שום לוגו, כותרת, עוצמת קול, מסך מלא או "שורט" של יוטיוב.
function MinimalControls({ progress, onStopClick, onSeek }) {
  return (
    <div
      className="absolute bottom-0 inset-x-0 flex items-center gap-2 px-2 py-1.5 bg-black/55"
      onClick={(e) => e.stopPropagation()}
    >
      <button
        type="button"
        onClick={onStopClick}
        aria-label="עצירה"
        className="shrink-0 w-6 h-6 rounded-full bg-white/20 flex items-center justify-center"
      >
        <svg width="12" height="12" viewBox="0 0 24 24" fill="white">
          <rect x="5" y="4" width="5" height="16" rx="1" />
          <rect x="14" y="4" width="5" height="16" rx="1" />
        </svg>
      </button>
      <input
        type="range"
        min={0}
        max={1}
        step={0.001}
        value={Number.isFinite(progress) ? progress : 0}
        onChange={onSeek}
        className="flex-1 h-1 accent-white cursor-pointer"
      />
    </div>
  );
}

// וידאו/שורט אחד בסקשן "הופעות", אחיד לגמרי בין יוטיוב וקבצי mp4 מקומיים:
// כל עוד לא לוחצים פליי מוצגת תמונת כיסוי מטושטשת קלות עם כפתור פליי וכותרת
// (חדים, לא מטושטשים); לחיצה מחליפה לנגן אמיתי עם סרגל שליטה מינימלי משלנו
// (עצירה + פס התקדמות גרירה בלבד - לא פקדי ברירת המחדל של יוטיוב/הדפדפן);
// עצירה/סיום מחזירים לתמונת הכיסוי. ה-onPlay מדווח להורה כדי שיעצור כל
// סרטון אחר שמתנגן (לא ניתן לשני סרטונים לנגן במקביל).
function VideoTile({ id, video, playButtonSize, onPlay, onStop, registerController }) {
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const videoRef = useRef(null);
  const ytPlayerRef = useRef(null);
  const pollRef = useRef(null);

  useEffect(() => {
    if (!video?.src) return;
    registerController(id, { pause: () => videoRef.current?.pause() });
  }, [id, video, registerController]);

  useEffect(() => () => clearInterval(pollRef.current), []);

  if (!video) return null;

  if (!playing) {
    const posterSrc = video.poster || (video.youtubeId ? `https://img.youtube.com/vi/${video.youtubeId}/hqdefault.jpg` : undefined);
    return (
      <button
        type="button"
        onClick={() => {
          setProgress(0);
          setPlaying(true);
        }}
        className="relative block w-full h-full"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={posterSrc} alt="" className="w-full h-full object-cover" style={POSTER_BLUR_STYLE} />
        <span className="absolute inset-0 flex items-center justify-center bg-black/20">
          <span
            className={`${playButtonSize === "lg" ? "w-20 h-20 sm:w-24 sm:h-24" : "w-10 h-10"} rounded-full bg-black/60 flex items-center justify-center`}
          >
            <svg width={playButtonSize === "lg" ? 40 : 16} height={playButtonSize === "lg" ? 40 : 16} viewBox="0 0 24 24" fill="white">
              <path d="M8 5v14l11-7z" />
            </svg>
          </span>
        </span>
        {video.title && (
          <span
            className={`absolute bottom-1 inset-x-1 truncate rounded bg-black/40 font-semibold text-white ${
              playButtonSize === "lg" ? "text-sm py-1 px-3" : "text-[10px] py-0.5 px-1"
            }`}
          >
            {video.title}
          </span>
        )}
      </button>
    );
  }

  if (video.youtubeId) {
    return (
      <div className="relative w-full h-full">
        <YouTubePlayerBox
          youtubeId={video.youtubeId}
          onReady={(player, YT) => {
            ytPlayerRef.current = player;
            registerController(id, { pause: () => player.pauseVideo?.() });
            player.addEventListener("onStateChange", (e) => {
              if (e.data === YT.PlayerState.PLAYING) {
                onPlay(id);
                clearInterval(pollRef.current);
                pollRef.current = setInterval(() => {
                  const d = player.getDuration?.() || 0;
                  const c = player.getCurrentTime?.() || 0;
                  setProgress(d ? c / d : 0);
                }, 250);
              } else if (e.data === YT.PlayerState.PAUSED || e.data === YT.PlayerState.ENDED) {
                clearInterval(pollRef.current);
                setPlaying(false);
                onStop(id);
              }
            });
          }}
        />
        <MinimalControls
          progress={progress}
          onStopClick={() => ytPlayerRef.current?.pauseVideo?.()}
          onSeek={(e) => {
            const p = parseFloat(e.target.value);
            setProgress(p);
            const d = ytPlayerRef.current?.getDuration?.() || 0;
            ytPlayerRef.current?.seekTo?.(p * d, true);
          }}
        />
      </div>
    );
  }

  return (
    <div className="relative w-full h-full">
      <video
        ref={videoRef}
        className="w-full h-full object-cover"
        autoPlay
        onPlay={() => onPlay(id)}
        onPause={() => {
          setPlaying(false);
          onStop(id);
        }}
        onEnded={() => {
          setPlaying(false);
          onStop(id);
        }}
        onTimeUpdate={(e) => {
          const d = e.currentTarget.duration;
          setProgress(d ? e.currentTarget.currentTime / d : 0);
        }}
      >
        <source src={video.src} type="video/mp4" />
      </video>
      <MinimalControls
        progress={progress}
        onStopClick={() => videoRef.current?.pause()}
        onSeek={(e) => {
          const p = parseFloat(e.target.value);
          setProgress(p);
          if (videoRef.current?.duration) videoRef.current.currentTime = p * videoRef.current.duration;
        }}
      />
    </div>
  );
}

function FeaturedVideo({ id, video, onPlay, onStop, registerController }) {
  if (!video) return null;
  const isVertical = video.src && !video.youtubeId;
  const boxClass = `relative mx-auto rounded-2xl overflow-hidden shadow-lg ${
    isVertical ? "aspect-[9/16] max-w-xs sm:max-w-sm" : "aspect-video w-full max-w-4xl"
  }`;

  return (
    <div className={boxClass}>
      <VideoTile id={id} video={video} playButtonSize="lg" onPlay={onPlay} onStop={onStop} registerController={registerController} />
    </div>
  );
}

// אריח שורט אחד ברשת 4 השורטים.
function ShortTile({ id, video, onPlay, onStop, registerController }) {
  return (
    <div className="relative aspect-[9/16] rounded-xl overflow-hidden">
      <VideoTile id={id} video={video} playButtonSize="sm" onPlay={onPlay} onStop={onStop} registerController={registerController} />
    </div>
  );
}

function VideosSection({ videos = [], placeholderCount = 0, dark = false }) {
  const anyVertical = videos.some((v) => v.src && !v.youtubeId);
  const placeholderIsVertical = anyVertical;

  if (videos.length === 0 && placeholderCount === 0) return null;

  return (
    <div className="flex flex-wrap justify-center gap-3">
      {videos.map((v, i) => {
        const isVertical = v.src && !v.youtubeId;
        return (
          <div
            key={i}
            className={`${isVertical ? "w-24" : "w-full sm:w-64"} ${
              isVertical ? "aspect-[9/16]" : "aspect-video"
            } rounded-xl overflow-hidden`}
          >
            {v.youtubeId ? (
              <iframe
                className="w-full h-full"
                src={`https://www.youtube.com/embed/${v.youtubeId}`}
                title={v.title || "סרטון"}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            ) : (
              <video
                className="w-full h-full object-cover"
                controls
                preload="none"
                poster={v.poster}
              >
                <source src={v.src} type="video/mp4" />
              </video>
            )}
          </div>
        );
      })}
      {Array.from({ length: placeholderCount }).map((_, i) => (
        <div
          key={`ph-${i}`}
          className={placeholderIsVertical ? "w-24" : "w-full sm:w-64"}
        >
          <PlaceholderTile
            icon="▶️"
            label="סרטון יתווסף"
            className={placeholderIsVertical ? "aspect-[9/16]" : "aspect-video"}
            dark={dark}
          />
        </div>
      ))}
    </div>
  );
}

export default function HibaEpkPage() {
  const [lightbox, setLightbox] = useState(null);
  const [quoteModalOpen, setQuoteModalOpen] = useState(false);
  const [quotePasswordInput, setQuotePasswordInput] = useState("");
  const [quoteError, setQuoteError] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  // מניעת ניגון מקביל בסקשן ההופעות: כשסרטון מתחיל לנגן, כל סרטון אחר
  // שמתנגן נעצר אוטומטית (וחוזר בעצמו לתמונת הכיסוי שלו).
  const [activeVideoId, setActiveVideoId] = useState(null);
  const videoControllers = useRef({});
  const registerVideoController = useCallback((id, controller) => {
    videoControllers.current[id] = controller;
  }, []);
  const handleVideoPlay = useCallback((id) => {
    setActiveVideoId((prev) => {
      if (prev !== null && prev !== id) {
        videoControllers.current[prev]?.pause();
      }
      return id;
    });
  }, []);
  const handleVideoStop = useCallback((id) => {
    setActiveVideoId((prev) => (prev === id ? null : prev));
  }, []);

  // הצעת המחיר כוללת מחירים, ולכן ההורדה שלה מוגנת בסיסמה (מתחלפת אוטומטית
  // מדי חודש, ראו src/lib/hibaQuotePassword.js). במקום window.prompt/alert
  // הדיפולטיביים - מודאל מעוצב בסגנון ה-lightbox למטה.
  const openQuoteModal = useCallback(() => {
    setQuotePasswordInput("");
    setQuoteError(null);
    setQuoteModalOpen(true);
  }, []);

  const closeQuoteModal = useCallback(() => {
    setQuoteModalOpen(false);
  }, []);

  const handleQuotePasswordSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      setQuoteLoading(true);
      setQuoteError(null);
      try {
        const res = await fetch(
          `/api/hiba-epk/quote-pdf?password=${encodeURIComponent(quotePasswordInput)}`
        );
        if (!res.ok) {
          setQuoteError("סיסמה שגויה");
          return;
        }
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "hiba-haatzaat-mechir.pdf";
        a.click();
        URL.revokeObjectURL(url);
        setQuoteModalOpen(false);
      } catch {
        setQuoteError("שגיאה בהורדת הקובץ, נסה שוב");
      } finally {
        setQuoteLoading(false);
      }
    },
    [quotePasswordInput]
  );

  // כפתור "יצירת קשר" בראש העמוד צריך לגלול עד ממש סוף הדף (שם נמצאים כפתורי
  // יצירת הקשר עצמם), לא רק לראש סקשן "הזמנת הופעה" - אחרת הכפתורים לא
  // נראים מיד. גלילה ל-document.documentElement.scrollHeight עצמו.
  const handleScrollToContact = useCallback((e) => {
    e.preventDefault();
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: "smooth" });
  }, []);

  return (
    <div dir="rtl" style={{ background: theme.bg, color: theme.text }} className="min-h-screen">
      {/* Hero - מחשב: תמונה על כל המסך עם הטקסט מונח עליה (ללא שינוי) */}
      <section
        className="hidden sm:flex relative h-screen items-center justify-center text-center px-6"
        style={{
          background: HIBA_BAND.heroImage
            ? `linear-gradient(180deg, rgba(30,20,10,0.35) 0%, rgba(30,20,10,0.65) 100%), url(${HIBA_BAND.heroImage.src}) center 25%/cover no-repeat`
            : `linear-gradient(160deg, ${theme.accent} 0%, ${theme.accentHover} 100%)`,
        }}
      >
        <div className="max-w-2xl">
          <div className="text-5xl sm:text-6xl font-bold tracking-wide text-white mb-4">
            {HIBA_BAND.name}
          </div>
          <p className="text-lg sm:text-xl text-white/90">{HIBA_BAND.tagline}</p>
          <div className="mt-10">
            <a
              href="#contact"
              onClick={handleScrollToContact}
              className="inline-block rounded-full px-8 py-3 font-semibold text-white border border-white/70 hover:bg-white/10 transition"
            >
              יצירת קשר להזמנת מופע
            </a>
          </div>
        </div>
        {/* עטיפה עם flex+inset-x-0 במקום left-1/2+translate-x: animate-bounce
            מפעיל transform על כל פריים ו"דורס" טרנספורם-מרכוז על אותו
            אלמנט, מה שהזיז את הסמן קצת ימינה ממרכז התוכן בפועל. */}
        <div className="absolute bottom-6 inset-x-0 flex justify-center pointer-events-none">
          <button
            type="button"
            onClick={() =>
              document.getElementById("about")?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            aria-label="גלילה לתוכן הבא"
            className="pointer-events-auto text-white/80 hover:text-white transition animate-bounce"
          >
            <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M6 9l6 6 6-6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>
      </section>

      {/* Hero - נייד: התמונה פנורמית ורחבה מאוד, ובגובה מסך מלא נשאר ממנה
          רק פס צר באמצע. לכן בנייד היא מוצגת ברוחב מלא לפי היחס האמיתי שלה
          (כמעט בלי חיתוך), והטקסט יושב מתחתיה על רקע רגיל במקום מונח עליה. */}
      <section className="sm:hidden" style={{ background: theme.bg }}>
        {HIBA_BAND.heroImage ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={HIBA_BAND.heroImage.src}
            alt={HIBA_BAND.heroImage.alt || ""}
            className="w-full object-cover aspect-[2200/933]"
            style={{ objectPosition: "center 42%" }}
          />
        ) : (
          <div
            className="w-full aspect-[2200/933]"
            style={{ background: `linear-gradient(160deg, ${theme.accent} 0%, ${theme.accentHover} 100%)` }}
          />
        )}
        <div className="px-6 py-10 text-center">
          <div className="text-4xl font-bold tracking-wide mb-3" style={{ color: theme.text }}>
            {HIBA_BAND.name}
          </div>
          <p className="text-base" style={{ color: theme.textMuted }}>
            {HIBA_BAND.tagline}
          </p>
          <div className="mt-6">
            <a
              href="#contact"
              onClick={handleScrollToContact}
              className="inline-block rounded-full px-7 py-3 font-semibold text-sm text-white"
              style={{ background: theme.accent }}
            >
              יצירת קשר להזמנת מופע
            </a>
          </div>
        </div>
      </section>

      {/* About */}
      <FullScreenSection id="about" nextId="videos">
        <h2 className="text-2xl font-bold mb-4" style={{ color: theme.accent }}>
          ההרכב
        </h2>
        {HIBA_BAND.aboutImage && (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={HIBA_BAND.aboutImage.src}
            alt={HIBA_BAND.aboutImage.alt || ""}
            className="w-full rounded-2xl mb-8 object-cover aspect-[4/3] sm:aspect-[16/9]"
            style={{ objectPosition: "center top", filter: "brightness(0.85) saturate(0.92)" }}
          />
        )}
        <p className="leading-relaxed text-base max-w-2xl mx-auto" style={{ color: theme.textMuted }}>
          {HIBA_BAND.about}
        </p>
        {HIBA_BAND.members?.length > 0 && (
          <div className="mt-10 flex flex-wrap justify-center gap-x-8 gap-y-3 text-base">
            {HIBA_BAND.members.map((m) => (
              <div key={m.name}>
                <span className="font-semibold" style={{ color: theme.text }}>
                  {m.name}
                </span>
                <span style={{ color: theme.textMuted }}> · {m.role}</span>
              </div>
            ))}
          </div>
        )}
      </FullScreenSection>

      {/* Videos */}
      <FullScreenSection id="videos" background={theme.dark} dark align="center" nextId="gallery">
        <h2 className="text-2xl font-bold mb-6" style={{ color: theme.accent }}>
          הופעות
        </h2>
        {HIBA_BAND.videos?.length > 0 ? (
          <>
            <FeaturedVideo
              id={0}
              video={HIBA_BAND.videos[0]}
              onPlay={handleVideoPlay}
              onStop={handleVideoStop}
              registerController={registerVideoController}
            />
            {/* בנייד: רצועת החלקה (slide) עם שורט אחד גדול בכל פעם, עם קצת
                הצצה לשורט הבא בצד. במחשב: חוזר להיות רשת 4 טורים רגילה,
                באותו רוחב מלא כמו הסרטון המרכזי. */}
            <div className="mt-4 w-full max-w-4xl mx-auto">
              <div className="flex gap-4 overflow-x-auto snap-x snap-mandatory -mx-6 px-6 sm:mx-0 sm:px-0 sm:grid sm:grid-cols-4 sm:gap-3 sm:overflow-visible">
                {HIBA_BAND.videos.slice(1).map((v, i) => (
                  <div key={i + 1} className="shrink-0 w-[55%] snap-center sm:w-auto sm:shrink">
                    <ShortTile
                      id={i + 1}
                      video={v}
                      onPlay={handleVideoPlay}
                      onStop={handleVideoStop}
                      registerController={registerVideoController}
                    />
                  </div>
                ))}
                {Array.from({ length: Math.max(0, 4 - (HIBA_BAND.videos.length - 1)) }).map((_, i) => (
                  <div key={`ph-${i}`} className="shrink-0 w-[55%] snap-center sm:w-auto sm:shrink">
                    <PlaceholderTile icon="▶️" label="סרטון יתווסף" className="aspect-[9/16]" dark />
                  </div>
                ))}
              </div>
            </div>
          </>
        ) : (
          <VideosSection videos={[]} placeholderCount={3} dark />
        )}
      </FullScreenSection>

      {/* Gallery */}
      <FullScreenSection id="gallery" background={theme.dark} dark nextId="contact">
        <h2 className="text-2xl font-bold mb-6" style={{ color: theme.accent }}>
          רגעים מהדרך
        </h2>
        <GallerySection images={HIBA_BAND.gallery.slice(0, 20)} onOpen={setLightbox} />
        <p className="mt-4 text-xs" style={{ color: theme.darkTextMuted }}>
          צילומים: אדר ענקי, שיר תשובה, יעקב בוטה
        </p>
      </FullScreenSection>

      {/* סקשן "הופעות קרובות" הוסר זמנית מהעמוד - הקוד שלו נשאר למטה בהערה
          למקרה שירצו להחזיר אותו בהמשך. */}
      {/* <FullScreenSection id="upcoming" align="center" nextId="contact">
        <h2 className="text-2xl font-bold mb-6" style={{ color: theme.accent }}>
          הופעות קרובות
        </h2>
        {HIBA_UPCOMING_SHOWS.length > 0 ? (
          <div className="flex flex-col gap-4 max-w-xl mx-auto">
            {HIBA_UPCOMING_SHOWS.map((show, i) => (
              <div
                key={i}
                className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border px-5 py-4"
                style={{ borderColor: theme.stone }}
              >
                <div>
                  <div className="font-bold" style={{ color: theme.accent }}>
                    {formatHebrewShowDate(show.date)}
                  </div>
                  <div className="text-sm" style={{ color: theme.textMuted }}>
                    {show.venue}
                    {show.city ? ` · ${show.city}` : ""}
                  </div>
                </div>
                {show.ticketUrl && (
                  <a
                    href={show.ticketUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-block rounded-full px-5 py-2 text-sm font-semibold text-white shadow transition"
                    style={{ background: theme.accent }}
                  >
                    כרטיסים
                  </a>
                )}
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm" style={{ color: theme.textMuted }}>
            בקרוב יתעדכנו כאן הופעות קרובות לקהל הרחב.
          </p>
        )}
      </FullScreenSection> */}

      {/* הזמנת הופעה + יצירת קשר - הכל בסקשן אחד */}
      <FullScreenSection id="contact" background={theme.bgLight} align="center">
        <h2 className="text-2xl font-bold mb-3" style={{ color: theme.accent }}>
          הזמנת הופעה
        </h2>
        <p className="text-sm max-w-xl mx-auto mb-6" style={{ color: theme.textMuted }}>
          להקת היבַּא מעלה שני סוגי הופעות, המתאימות לאירועים שונים:
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 mb-8">
          {HIBA_SHOWS.map((show) => (
            <div key={show.id} className="flex flex-col items-center">
              {show.image && (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={show.image.src}
                  alt={show.image.alt || ""}
                  className="w-full rounded-xl mb-3 object-cover aspect-[16/9]"
                />
              )}
              <h3 className="text-lg font-bold mb-1" style={{ color: theme.accent }}>
                {show.title}
              </h3>
              <p className="text-sm" style={{ color: theme.textMuted }}>
                {show.subtitle}
              </p>
              {show.description && (
                <p className="text-xs leading-relaxed mt-2" style={{ color: theme.text }}>
                  {show.description}
                </p>
              )}
            </div>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
          <button
            type="button"
            onClick={openQuoteModal}
            className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-white text-sm shadow transition w-full sm:w-64"
            style={{ background: theme.accent }}
          >
            📄 הצעת מחיר PDF
          </button>
          {HIBA_CONTACT.whatsapp ? (
            <a
              href={`https://wa.me/${HIBA_CONTACT.whatsapp}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full px-6 py-3 font-semibold text-sm border transition w-full sm:w-64"
              style={{ borderColor: "#25D366", color: "#1b8a44" }}
            >
              💬 יצירת קשר בוואטסאפ
            </a>
          ) : (
            <PlaceholderTile label="מספר וואטסאפ יתווסף" icon="💬" className="aspect-[3/1] w-full sm:w-64" />
          )}
        </div>
      </FullScreenSection>

      {/* מודאל סיסמת הצעת מחיר */}
      {quoteModalOpen && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-6"
          onClick={closeQuoteModal}
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleQuotePasswordSubmit}
            className="w-full max-w-sm rounded-2xl p-6 shadow-xl"
            style={{ background: theme.bg }}
          >
            <h3 className="text-lg font-bold mb-2" style={{ color: theme.accent }}>
              הצעת מחיר PDF
            </h3>
            <p className="text-sm mb-4" style={{ color: theme.textMuted }}>
              הצעת המחיר כוללת מחירים, ולכן ההורדה מוגנת בסיסמה.
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoFocus
              value={quotePasswordInput}
              onChange={(e) => {
                setQuotePasswordInput(e.target.value);
                setQuoteError(null);
              }}
              placeholder="הזן סיסמה"
              className="w-full rounded-lg border px-4 py-2 text-base mb-2 text-center tracking-widest"
              style={{ borderColor: theme.stone, background: "white", color: theme.text }}
            />
            {quoteError && (
              <p className="text-sm mb-2" style={{ color: theme.accent }}>
                {quoteError}
              </p>
            )}
            <div className="flex gap-3 mt-4">
              <button
                type="button"
                onClick={closeQuoteModal}
                className="flex-1 rounded-full px-4 py-2 text-sm font-semibold border"
                style={{ borderColor: theme.stone, color: theme.textMuted }}
              >
                ביטול
              </button>
              <button
                type="submit"
                disabled={quoteLoading || !quotePasswordInput}
                className="flex-1 rounded-full px-4 py-2 text-sm font-semibold text-white shadow disabled:opacity-50"
                style={{ background: theme.accent }}
              >
                {quoteLoading ? "בודק..." : "הורדה"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Lightbox */}
      {lightbox && (
        <div
          className="fixed inset-0 bg-black/80 flex items-center justify-center z-50 p-6"
          onClick={() => setLightbox(null)}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.src}
            alt={lightbox.alt || ""}
            className="max-w-full max-h-full rounded-lg"
          />
        </div>
      )}
    </div>
  );
}
