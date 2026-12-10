import { addDays } from './dates'
import type { AppData, ExtraBlock, HistoryEntry, HomeworkItem, RecurringBlock, Subject } from './types'
import { plan, remaining, buildBlocks } from './planner'

const uid = () => (globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(16).slice(2)}`)

export const DEFAULT_SUBJECTS: Omit<Subject, 'id'>[] = [
  { name: 'Rekenen', icon: '🔢' },
  { name: 'Taal', icon: '✏️' },
  { name: 'Spelling', icon: '🔤' },
  { name: 'Lezen', icon: '📖' },
  { name: 'Aardrijkskunde', icon: '🌍' },
]

export function createInitialData(name: string, today: string): AppData {
  return {
    version: 1,
    child: { id: uid(), name },
    subjects: DEFAULT_SUBJECTS.map((s) => ({ ...s, id: uid() })),
    items: [],
    schedule: [],
    extraBlocks: [],
    cancelled: [],
    closedThrough: addDays(today, -1),
    history: {},
  }
}

/* ---------- huiswerk ---------- */
export type NewItem = Omit<HomeworkItem, 'id' | 'done' | 'dismissed'>

export const addItem = (data: AppData, item: NewItem): AppData => ({
  ...data,
  items: [...data.items, { ...item, id: uid(), done: 0 }],
})

export const updateItem = (data: AppData, id: string, patch: Partial<NewItem>): AppData => ({
  ...data,
  items: data.items.map((i) => {
    if (i.id !== id) return i
    const next = { ...i, ...patch }
    next.done = Math.min(next.done, next.total)
    return next
  }),
})

export const dismissItem = (data: AppData, id: string): AppData => ({
  ...data,
  items: data.items.map((i) => (i.id === id ? { ...i, dismissed: true } : i)),
})

export const deleteItem = (data: AppData, id: string): AppData => ({ ...data, items: data.items.filter((i) => i.id !== id) })

/* ---------- dag invullen ---------- */
export interface DayEntry {
  itemId: string
  planned: number
  done: number
}

/**
 * Registreert de voortgang van een dag. De planning start daarna de dag erna,
 * dus de volgende `plan()` is automatisch de herberekening.
 */
export function closeDay(data: AppData, date: string, entries: DayEntry[]): AppData {
  const history: HistoryEntry[] = []
  const items = data.items.map((item) => {
    const mine = entries.filter((e) => e.itemId === item.id)
    if (mine.length === 0) return item
    const doneToday = Math.min(
      remaining(item),
      mine.reduce((s, e) => s + Math.max(0, e.done), 0),
    )
    history.push({
      itemId: item.id,
      subjectId: item.subjectId,
      title: item.title,
      unit: item.unit,
      planned: mine.reduce((s, e) => s + e.planned, 0),
      done: doneToday,
    })
    return { ...item, done: item.done + doneToday }
  })
  return {
    ...data,
    items,
    history: { ...data.history, [date]: history },
    closedThrough: date > data.closedThrough ? date : data.closedThrough,
  }
}

/* ---------- blokken ---------- */
export const toggleCancelled = (data: AppData, key: string): AppData => ({
  ...data,
  cancelled: data.cancelled.includes(key) ? data.cancelled.filter((k) => k !== key) : [...data.cancelled, key],
})

export const addRecurringBlock = (data: AppData, b: Omit<RecurringBlock, 'id'>): AppData => ({
  ...data,
  schedule: [...data.schedule, { ...b, id: uid() }],
})
export const removeRecurringBlock = (data: AppData, id: string): AppData => ({ ...data, schedule: data.schedule.filter((b) => b.id !== id) })

export const addExtraBlock = (data: AppData, b: Omit<ExtraBlock, 'id'>): AppData => ({
  ...data,
  extraBlocks: [...data.extraBlocks, { ...b, id: uid() }],
})
export const removeExtraBlock = (data: AppData, id: string): AppData => ({ ...data, extraBlocks: data.extraBlocks.filter((b) => b.id !== id) })

/* ---------- vakken ---------- */
export const addSubject = (data: AppData, s: Omit<Subject, 'id'>): AppData => ({ ...data, subjects: [...data.subjects, { ...s, id: uid() }] })
export const updateSubject = (data: AppData, id: string, patch: Partial<Omit<Subject, 'id'>>): AppData => ({
  ...data,
  subjects: data.subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)),
})
/** Een vak met huiswerk kan niet verwijderd worden. */
export const canDeleteSubject = (data: AppData, id: string) => !data.items.some((i) => i.subjectId === id && !i.dismissed)
export const deleteSubject = (data: AppData, id: string): AppData =>
  canDeleteSubject(data, id) ? { ...data, subjects: data.subjects.filter((s) => s.id !== id) } : data

/* ---------- back-up ---------- */
export function parseBackup(text: string): AppData {
  const d = JSON.parse(text)
  const ok =
    d && d.version === 1 && d.child && Array.isArray(d.subjects) && Array.isArray(d.items) && Array.isArray(d.schedule) &&
    Array.isArray(d.extraBlocks) && Array.isArray(d.cancelled) && typeof d.closedThrough === 'string' && d.history && typeof d.history === 'object'
  if (!ok) throw new Error('Dit is geen geldig back-upbestand.')
  return d as AppData
}

/**
 * Dagen in het verleden zonder geplande taken hoeven niet ingevuld te worden. Schuift closedThrough op
 * tot de dag vóór de eerste voorbije dag mét taken (of tot gisteren). Zo worden nieuwe items nooit
 * op voorbije blokken gepland.
 */
export function advanceIdleDays(data: AppData, today: string): AppData {
  const yesterday = addDays(today, -1)
  if (data.closedThrough >= yesterday) return data
  const { assignments } = plan(data, today)
  const from = addDays(data.closedThrough, 1)
  const firstBusy = buildBlocks(data, from, yesterday).find((b) => !b.cancelled && assignments[b.key]?.length)
  const target = firstBusy ? addDays(firstBusy.date, -1) : yesterday
  return target > data.closedThrough ? { ...data, closedThrough: target } : data
}
