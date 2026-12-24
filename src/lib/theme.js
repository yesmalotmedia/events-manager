export const HIBA_EVENTS = ['הופעה להקת היבא', 'הופעה להקת היבא דואו']

export function isHiba(eventType) {
  return HIBA_EVENTS.includes(eventType)
}

export const HIBA_THEME = {
  bg:        '#F3EDE4',
  bgLight:   '#E9E2D6',
  stone:     '#C9C1B3',
  text:      '#1E1E1E',
  textMuted: '#5B544B',
  accent:    '#C4552A',
  accentHover: '#A83D1E',
  dark:      '#17130F',
  darkText:  '#F3EDE4',
  darkTextMuted: '#B7AE9F',
}

export const RUACH_THEME = {
  bg:        '#F5F0E8',
  bgLight:   '#eef3fa',
  stone:     '#E8DFD0',
  text:      '#2A1F14',
  textMuted: '#755F4D',
  accent:    '#2C4A7C',
  accentHover: '#1c3054',
}

export function getTheme(eventType) {
  return isHiba(eventType) ? HIBA_THEME : RUACH_THEME
}

export function getDocTitle(eventType, docType) {
  // docType: 'הזמנה' | 'הצעת מחיר' | 'הזמנה לחתימה' | 'הזמנה חתומה' | 'פרטי חיוב'
  return `רוח צפת | ${eventType} — ${docType}`
}

export function getEmailSubject(eventType, docType) {
  return getDocTitle(eventType, docType)
}

export function getCancelTerms(eventType) {
  if (isHiba(eventType)) {
    return [
      'עד 60 יום לפני האירוע — ללא תשלום',
      'בין 60 ל-30 יום לפני — 30 אחוז מסכום העסקה',
      'בין 30 ל-14 יום לפני — 50 אחוז מסכום העסקה',
      'פחות מ-14 יום ועד לאירוע — 100 אחוז מסכום העסקה',
    ]
  }
  return [
    'עד 21 ימי עסקים לפני האירוע - ללא תשלום',
    'בין 21 ל-14 ימי עסקים - 50 אחוז מסכום העסקה',
    'פחות מ-14 ימי עסקים ועד האירוע - 100 אחוז מהעסקה',
  ]
}
