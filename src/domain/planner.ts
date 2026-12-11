import { addDays, addMinutes, weekStart, weekday } from './dates'
import type { AppData, Assignment, Block, HomeworkItem, Plan } from './types'

export const remaining = (item: HomeworkItem): number => Math.max(0, item.total - item.done)

/** Maakwerk dat na de deadline nog niet af is: "Nog te doen". */
export const isOverdue = (item: HomeworkItem, today: string): boolean =>
  item.type === 'maken' && !item.dismissed && item.deadline < today && remaining(item) > 0

/**
 * Zichtbaar in het overzicht:
 * - maken: tot het af is of de deadline voorbij is
 * - leren: tot de toets geweest is (de dag erna verdwijnt het)
 */
export const isVisible = (item: HomeworkItem, today: string): boolean => {
  if (item.dismissed) return false
  if (item.type === 'maken') return item.deadline >= today || remaining(item) > 0
  return item.deadline >= today
}

export const blockKey = (date: string, start: string) => `${date}T${start}`

/** Alle blokken (ook geannuleerde, met vlag) tussen twee datums, inclusief. */
export function buildBlocks(data: AppData, from: string, to: string): Block[] {
  const cancelled = new Set(data.cancelled)
  const out: Block[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) {
    for (const r of data.schedule) {
      if (r.weekday !== weekday(d)) continue
      const key = blockKey(d, r.start)
      out.push({ key, date: d, start: r.start, end: addMinutes(r.start, r.minutes), minutes: r.minutes, cancelled: cancelled.has(key), extra: false })
    }
    for (const e of data.extraBlocks) {
      if (e.date !== d) continue
      const key = blockKey(d, e.start)
      out.push({ key, date: d, start: e.start, end: addMinutes(e.start, e.minutes), minutes: e.minutes, cancelled: cancelled.has(key), extra: true })
    }
  }
  return out.sort((a, b) => a.key.localeCompare(b.key))
}

/**
 * Planner v1.
 * - Elke eenheid telt even zwaar.
 * - Het open werk van een item wordt evenredig met de blokduur verdeeld over de beschikbare blokken.
 * - Maken: blokken tot en met de deadline. Leren: blokken vóór de toetsdatum, met `perWeek` sessies
 *   per week, gelijkmatig gespreid; de laatste sessie is "herhalen".
 * - Achterstand: ingepland in de eerstvolgende twee blokken.
 * - Items worden verwerkt op volgorde van deadline.
 */
export function plan(data: AppData, today: string): Plan {
  const from = addDays(data.closedThrough, 1)
  const blocks = buildBlocks(data, from, addDays(from, 200)).filter((b) => !b.cancelled)
  const assignments: Record<string, Assignment[]> = {}
  const warnings: HomeworkItem[] = []

  const open = data.items
    .filter((i) => isVisible(i, today) && remaining(i) > 0)
    .sort((a, b) => a.deadline.localeCompare(b.deadline) || a.id.localeCompare(b.id))

  for (const item of open) {
    const overdue = isOverdue(item, today)
    let usable = overdue
      ? blocks.slice(0, 2)
      : blocks.filter((b) => (item.type === 'maken' ? b.date <= item.deadline : b.date < item.deadline))

    if (item.type === 'leren' && usable.length > 0) usable = pickSessions(usable, item.perWeek ?? 2)

    if (usable.length === 0) {
      warnings.push(item)
      continue
    }

    let rest = remaining(item)
    let minutesLeft = usable.reduce((s, b) => s + b.minutes, 0)
    usable.forEach((b, idx) => {
      const last = idx === usable.length - 1
      const units = last ? rest : Math.round((rest * b.minutes) / minutesLeft)
      minutesLeft -= b.minutes
      rest -= units
      if (units > 0) {
        ;(assignments[b.key] ||= []).push({ itemId: item.id, units, catchUp: overdue, review: item.type === 'leren' && last })
      }
    })
  }
  return { assignments, warnings }
}

/**
 * De stand van het huiswerk aan het begin van de eerste open dag: voortgang die op open dagen
 * (na closedThrough) is afgevinkt, wordt er weer afgehaald. Zo blijft de planning van vandaag stabiel
 * terwijl het kind afvinkt.
 */
export function revertOpenDays(data: AppData): AppData {
  const undo = new Map<string, number>()
  for (const [date, entries] of Object.entries(data.history)) {
    if (date <= data.closedThrough) continue
    for (const e of entries) undo.set(e.itemId, (undo.get(e.itemId) ?? 0) + e.done)
  }
  if (undo.size === 0) return data
  return { ...data, items: data.items.map((i) => (undo.has(i.id) ? { ...i, done: Math.max(0, i.done - undo.get(i.id)!) } : i)) }
}

/**
 * Planning zoals de app die toont: open dagen (t/m vandaag) staan vast en zijn gebaseerd op de stand
 * vóór het afvinken. Dagen daarna worden direct herberekend met de voortgang van nu.
 */
export function planWithToday(data: AppData, today: string): Plan {
  const horizon = data.closedThrough > today ? data.closedThrough : today
  const open = plan(revertOpenDays(data), today)
  const future = plan({ ...data, closedThrough: horizon }, today)
  const assignments: Record<string, Assignment[]> = {}
  for (const [key, list] of Object.entries(open.assignments)) if (key.slice(0, 10) <= horizon) assignments[key] = list
  for (const [key, list] of Object.entries(future.assignments)) assignments[key] = list
  return { assignments, warnings: future.warnings }
}

/** Kiest per week `perWeek` blokken, gelijkmatig gespreid. Het laatste blok vóór de toets telt altijd mee. */
function pickSessions(blocks: Block[], perWeek: number): Block[] {
  const byWeek = new Map<string, Block[]>()
  for (const b of blocks) {
    const w = weekStart(b.date)
    byWeek.set(w, [...(byWeek.get(w) ?? []), b])
  }
  const chosen = new Set<string>()
  for (const list of byWeek.values()) {
    if (perWeek >= list.length) list.forEach((b) => chosen.add(b.key))
    else if (perWeek <= 1) chosen.add(list[list.length - 1].key)
    else for (let k = 0; k < perWeek; k++) chosen.add(list[Math.round((k * (list.length - 1)) / (perWeek - 1))].key)
  }
  chosen.add(blocks[blocks.length - 1].key)
  return blocks.filter((b) => chosen.has(b.key))
}
