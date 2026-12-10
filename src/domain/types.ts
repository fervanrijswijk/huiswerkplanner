export type ItemType = 'maken' | 'leren'

export interface Subject {
  id: string
  name: string
  icon: string
}

export interface HomeworkItem {
  id: string
  subjectId: string
  title: string
  type: ItemType
  /** Eenheid van het werk, bijv. "opdrachten" of "pagina's". */
  unit: string
  total: number
  done: number
  /** Datum (YYYY-MM-DD). Bij leren is dit de toetsdatum. */
  deadline: string
  /** Alleen bij leren: aantal oefensessies per week. */
  perWeek?: number
  /** Door kind of ouder laten vervallen ("Niet meer nodig"). */
  dismissed?: boolean
}

/** Terugkerend blok in het weekrooster. weekday: 0 = maandag ... 6 = zondag. */
export interface RecurringBlock {
  id: string
  weekday: number
  start: string
  minutes: number
}

export interface ExtraBlock {
  id: string
  date: string
  start: string
  minutes: number
}

export interface HistoryEntry {
  itemId: string
  subjectId: string
  title: string
  unit: string
  planned: number
  done: number
}

export interface AppData {
  version: 1
  child: { id: string; name: string }
  subjects: Subject[]
  items: HomeworkItem[]
  schedule: RecurringBlock[]
  extraBlocks: ExtraBlock[]
  /** Geannuleerde blokken, als blockKey (datum + 'T' + starttijd). */
  cancelled: string[]
  /** Laatste dag waarvoor de voortgang is ingevuld. De planning start de dag erna. */
  closedThrough: string
  history: Record<string, HistoryEntry[]>
}

export interface Block {
  key: string
  date: string
  start: string
  end: string
  minutes: number
  cancelled: boolean
  extra: boolean
}

export interface Assignment {
  itemId: string
  units: number
  /** Achterstand die wordt ingehaald. */
  catchUp: boolean
  /** Laatste oefensessie vóór de toets. */
  review: boolean
}

export interface Plan {
  /** blockKey -> taken in dat blok */
  assignments: Record<string, Assignment[]>
  /** Items waarvoor geen blok meer beschikbaar is vóór de deadline. */
  warnings: HomeworkItem[]
}
