/** Datums zijn strings (YYYY-MM-DD) en worden in UTC gerekend, zodat zomertijd niets verschuift. */
const DAY_MS = 864e5

export const parseDate = (s: string): Date => new Date(s + 'T00:00:00Z')
export const formatDate = (d: Date): string => d.toISOString().slice(0, 10)
export const addDays = (s: string, n: number): string => formatDate(new Date(parseDate(s).getTime() + n * DAY_MS))
/** 0 = maandag ... 6 = zondag */
export const weekday = (s: string): number => (parseDate(s).getUTCDay() + 6) % 7
export const weekStart = (s: string): string => addDays(s, -weekday(s))

export function todayISO(now: Date = new Date()): string {
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${now.getFullYear()}-${m}-${d}`
}

export function addMinutes(time: string, minutes: number): string {
  const [h, m] = time.split(':').map(Number)
  const t = h * 60 + m + minutes
  return `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

const DAYS = ['Maandag', 'Dinsdag', 'Woensdag', 'Donderdag', 'Vrijdag', 'Zaterdag', 'Zondag']
const DAYS_SHORT = ['Ma', 'Di', 'Wo', 'Do', 'Vr', 'Za', 'Zo']
const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec']

export const dayName = (s: string) => DAYS[weekday(s)]
export const dayNameShort = (s: string) => DAYS_SHORT[weekday(s)]
export const dayNameOf = (weekdayIndex: number) => DAYS[weekdayIndex]
export const dayNumber = (s: string) => parseDate(s).getUTCDate()
export const monthShort = (s: string) => MONTHS[parseDate(s).getUTCMonth()]
/** "dinsdag 17 nov" */
export const longLabel = (s: string) => `${dayName(s).toLowerCase()} ${dayNumber(s)} ${monthShort(s)}`
/** "di 17 nov" */
export const shortLabel = (s: string) => `${dayNameShort(s).toLowerCase()} ${dayNumber(s)} ${monthShort(s)}`
export const WEEKDAY_NAMES = DAYS
