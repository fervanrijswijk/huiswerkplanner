import { addDays } from './dates'
import type { AppData, ExtraBlock, HistoryEntry, HomeworkItem, RecurringBlock, Subject } from './types'
import { plan, remaining, buildBlocks, revertOpenDays } from './planner'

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

/** Zet het aantal gedane eenheden van een item direct (los van een dag afsluiten). */
export const setItemDone = (data: AppData, id: string, done: number): AppData => ({
  ...data,
  items: data.items.map((i) => (i.id === id ? { ...i, done: Math.max(0, Math.min(i.total, Math.round(done))) } : i)),
})

export const dismissItem = (data: AppData, id: string): AppData => ({
  ...data,
  items: data.items.map((i) => (i.id === id ? { ...i, dismissed: true } : i)),
})

export const deleteItem = (data: AppData, id: string): AppData => ({ ...data, items: data.items.filter((i) => i.id !== id) })

/* ---------- afvinken per item ---------- */
/**
 * Registreert hoeveel van een item er op een dag is gedaan (los van andere items). Overschrijft een
 * eerdere registratie van dezelfde dag. De voortgang van het item wordt direct bijgewerkt.
 */
export function markItem(data: AppData, date: string, itemId: string, planned: number, done: number): AppData {
  const item = data.items.find((i) => i.id === itemId)
  if (!item) return data
  const day = data.history[date] ?? []
  const prev = day.find((e) => e.itemId === itemId)?.done ?? 0
  const doneNow = Math.max(0, Math.min(Math.round(done), remaining(item) + prev))
  const entry: HistoryEntry = { itemId, subjectId: item.subjectId, title: item.title, unit: item.unit, planned, done: doneNow }
  return {
    ...data,
    items: data.items.map((i) => (i.id === itemId ? { ...i, done: i.done - prev + doneNow } : i)),
    history: { ...data.history, [date]: [...day.filter((e) => e.itemId !== itemId), entry] },
  }
}

/** Haalt het vinkje van een item op een dag weg en zet de voortgang terug. */
export function unmarkItem(data: AppData, date: string, itemId: string): AppData {
  const prev = (data.history[date] ?? []).find((e) => e.itemId === itemId)
  if (!prev) return data
  return {
    ...data,
    items: data.items.map((i) => (i.id === itemId ? { ...i, done: Math.max(0, i.done - prev.done) } : i)),
    history: { ...data.history, [date]: data.history[date].filter((e) => e.itemId !== itemId) },
  }
}

/**
 * Sluit voorbije dagen af waarvan elk gepland item is afgevinkt (ook met 0). Een dag waarop iets
 * nog niet is ingevuld, blijft open; de app neemt nooit aan dat iets af is.
 */
export function settleDays(data: AppData, today: string): AppData {
  const { assignments } = plan(revertOpenDays(data), today)
  let closedThrough = data.closedThrough
  for (let d = addDays(closedThrough, 1); d < today; d = addDays(d, 1)) {
    const ids = new Set<string>()
    for (const b of buildBlocks(data, d, d)) for (const a of assignments[b.key] ?? []) ids.add(a.itemId)
    const marked = new Set((data.history[d] ?? []).map((e) => e.itemId))
    if ([...ids].some((id) => !marked.has(id))) break
    closedThrough = d
  }
  return closedThrough > data.closedThrough ? { ...data, closedThrough } : data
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
  const { assignments } = plan(revertOpenDays(data), today)
  const from = addDays(data.closedThrough, 1)
  const firstBusy = buildBlocks(data, from, yesterday).find((b) => !b.cancelled && assignments[b.key]?.length)
  const target = firstBusy ? addDays(firstBusy.date, -1) : yesterday
  return target > data.closedThrough ? { ...data, closedThrough: target } : data
}
