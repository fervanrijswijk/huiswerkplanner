import { describe, expect, it } from 'vitest'
import { advanceIdleDays, createInitialData, addItem, markItem, settleDays, toggleCancelled, unmarkItem } from './actions'
import { buildBlocks, plan, planWithToday, isOverdue, isVisible, blockKey } from './planner'
import type { AppData, HomeworkItem } from './types'

const TODAY = '2026-11-17' // dinsdag

function base(): AppData {
  const d = createInitialData('Sam', TODAY)
  d.closedThrough = '2026-11-16'
  d.schedule = [
    { id: 'r1', weekday: 0, start: '16:00', minutes: 45 }, // ma
    { id: 'r2', weekday: 1, start: '16:00', minutes: 45 }, // di
    { id: 'r3', weekday: 3, start: '16:00', minutes: 60 }, // do
    { id: 'r4', weekday: 5, start: '10:00', minutes: 60 }, // za
  ]
  return d
}
const subj = (d: AppData) => d.subjects[0].id
const withItem = (d: AppData, p: Partial<HomeworkItem> & Pick<HomeworkItem, 'total' | 'deadline'>): AppData =>
  addItem(d, { subjectId: subj(d), title: 'X', type: 'maken', unit: 'opdrachten', ...p })
const sum = (units: { units: number }[]) => units.reduce((s, a) => s + a.units, 0)

describe('buildBlocks', () => {
  it('maakt blokken uit het weekrooster en vlagt geannuleerde', () => {
    let d = base()
    d = toggleCancelled(d, blockKey('2026-11-17', '16:00'))
    const blocks = buildBlocks(d, '2026-11-17', '2026-11-19')
    expect(blocks.map((b) => b.key)).toEqual(['2026-11-17T16:00', '2026-11-19T16:00'])
    expect(blocks[0].cancelled).toBe(true)
    expect(blocks[1].end).toBe('17:00')
  })
})

describe('plan: maken', () => {
  it('verdeelt het werk evenredig met de blokduur en verliest niets', () => {
    const d = withItem(base(), { total: 18, deadline: '2026-11-20' }) // blokken: di 45 + do 60
    const p = plan(d, TODAY)
    const di = p.assignments['2026-11-17T16:00']
    const doo = p.assignments['2026-11-19T16:00']
    expect(sum(di) + sum(doo)).toBe(18)
    expect(sum(di)).toBe(8) // 18 * 45/105 = 7,7
    expect(sum(doo)).toBe(10)
  })

  it('plant niet voorbij de deadline', () => {
    const d = withItem(base(), { total: 6, deadline: '2026-11-17' })
    const p = plan(d, TODAY)
    expect(Object.keys(p.assignments)).toEqual(['2026-11-17T16:00'])
  })

  it('waarschuwt als er geen blok meer is vóór de deadline', () => {
    let d = withItem(base(), { total: 6, deadline: '2026-11-18' }) // woensdag: geen blok
    d = toggleCancelled(d, blockKey('2026-11-17', '16:00'))
    const p = plan(d, TODAY)
    expect(p.warnings).toHaveLength(1)
    expect(Object.keys(p.assignments)).toHaveLength(0)
  })

  it('overslaan van geannuleerde blokken', () => {
    let d = withItem(base(), { total: 10, deadline: '2026-11-20' })
    d = toggleCancelled(d, blockKey('2026-11-17', '16:00'))
    const p = plan(d, TODAY)
    expect(Object.keys(p.assignments)).toEqual(['2026-11-19T16:00'])
    expect(sum(p.assignments['2026-11-19T16:00'])).toBe(10)
  })

  it('verwerkt de vroegste deadline eerst en telt alles mee', () => {
    let d = withItem(base(), { total: 8, deadline: '2026-11-24' })
    d = withItem(d, { total: 4, deadline: '2026-11-17' })
    const p = plan(d, TODAY)
    const all = Object.values(p.assignments).flat()
    expect(sum(all)).toBe(12)
  })
})

describe('plan: leren', () => {
  it('plant alleen vóór de toetsdatum met het gekozen aantal sessies per week', () => {
    const d = withItem(base(), { type: 'leren', total: 30, deadline: '2026-11-26', perWeek: 2 })
    const p = plan(d, TODAY)
    const keys = Object.keys(p.assignments).sort()
    // week van 16 nov: di, do, za -> 2 gekozen; week van 23 nov: ma, di (voor do 26) -> 2 gekozen
    expect(keys.every((k) => k < '2026-11-26')).toBe(true)
    expect(keys.length).toBeLessThanOrEqual(4)
    expect(sum(Object.values(p.assignments).flat())).toBe(30)
  })

  it('markeert de laatste sessie als herhalen', () => {
    const d = withItem(base(), { type: 'leren', total: 10, deadline: '2026-11-26', perWeek: 2 })
    const p = plan(d, TODAY)
    const keys = Object.keys(p.assignments).sort()
    const last = p.assignments[keys[keys.length - 1]][0]
    expect(last.review).toBe(true)
    expect(p.assignments[keys[0]][0].review).toBe(false)
  })
})

describe('achterstand', () => {
  it('plant maakwerk na de deadline in de eerstvolgende twee blokken', () => {
    const d = withItem(base(), { total: 6, deadline: '2026-11-16' })
    const item = d.items[0]
    expect(isOverdue(item, TODAY)).toBe(true)
    const p = plan(d, TODAY)
    expect(Object.keys(p.assignments).sort()).toEqual(['2026-11-17T16:00', '2026-11-19T16:00'])
    expect(Object.values(p.assignments).flat().every((a) => a.catchUp)).toBe(true)
  })

  it('laat leren na de toets verdwijnen, maken blijft staan tot het af is', () => {
    const leren = { ...withItem(base(), { type: 'leren', total: 5, deadline: '2026-11-16' }).items[0] }
    expect(isVisible(leren, TODAY)).toBe(false)
    const maken = { ...withItem(base(), { total: 5, deadline: '2026-11-16' }).items[0] }
    expect(isVisible(maken, TODAY)).toBe(true)
    expect(isVisible({ ...maken, done: 5 }, TODAY)).toBe(false)
    expect(isVisible({ ...maken, dismissed: true }, TODAY)).toBe(false)
  })

  it('een nieuw item bij hetzelfde vak is los en wordt na de achterstand ingepland', () => {
    let d = withItem(base(), { total: 6, deadline: '2026-11-16' })
    d = withItem(d, { total: 8, deadline: '2026-11-20' })
    expect(d.items).toHaveLength(2)
    const p = plan(d, TODAY)
    expect(sum(Object.values(p.assignments).flat())).toBe(14)
  })
})

describe('markItem', () => {
  it('registreert voortgang per item en houdt de planning van vandaag stabiel', () => {
    let d = withItem(base(), { total: 10, deadline: '2026-11-20' })
    const id = d.items[0].id
    const before = planWithToday(d, TODAY)
    const planned = sum(before.assignments['2026-11-17T16:00'])
    d = markItem(d, TODAY, id, planned, 2)
    expect(d.items[0].done).toBe(2)
    expect(d.closedThrough).toBe('2026-11-16')
    expect(d.history[TODAY][0]).toMatchObject({ planned, done: 2 })
    const after = planWithToday(d, TODAY)
    expect(sum(after.assignments['2026-11-17T16:00'])).toBe(planned)
    expect(sum(after.assignments['2026-11-19T16:00'])).toBe(8)
  })

  it('overschrijft een eerdere registratie en begrenst op wat er open staat', () => {
    let d = withItem(base(), { total: 3, deadline: '2026-11-20' })
    const id = d.items[0].id
    d = markItem(d, TODAY, id, 2, 2)
    d = markItem(d, TODAY, id, 2, 99)
    expect(d.items[0].done).toBe(3)
    d = markItem(d, TODAY, id, 2, 0)
    expect(d.items[0].done).toBe(0)
  })

  it('unmarkItem haalt het vinkje weg', () => {
    let d = withItem(base(), { total: 5, deadline: '2026-11-20' })
    const id = d.items[0].id
    d = markItem(d, TODAY, id, 2, 2)
    d = unmarkItem(d, TODAY, id)
    expect(d.items[0].done).toBe(0)
    expect(d.history[TODAY]).toEqual([])
  })
})

describe('settleDays', () => {
  it('sluit een voorbije dag pas af als elk item is afgevinkt', () => {
    let d = withItem(base(), { total: 10, deadline: '2026-11-20' })
    const id = d.items[0].id
    const tomorrow = '2026-11-18'
    expect(settleDays(d, tomorrow).closedThrough).toBe('2026-11-16')
    d = markItem(d, TODAY, id, 3, 0)
    expect(settleDays(d, tomorrow).closedThrough).toBe(TODAY)
  })
})

describe('advanceIdleDays', () => {
  it('schuift over voorbije dagen zonder taken, zodat nieuw werk niet in het verleden landt', () => {
    let d = base()
    d.closedThrough = '2026-11-10'
    d = advanceIdleDays(d, TODAY)
    expect(d.closedThrough).toBe('2026-11-16')
    d = withItem(d, { total: 6, deadline: '2026-11-20' })
    expect(Object.keys(plan(d, TODAY).assignments).every((k) => k >= '2026-11-17')).toBe(true)
  })

  it('stopt vóór een voorbije dag die nog ingevuld moet worden', () => {
    let d = withItem(base(), { total: 6, deadline: '2026-11-20' })
    d.closedThrough = '2026-11-10'
    d = advanceIdleDays(d, TODAY)
    // eerste blok met taken is do 12 nov, dus closedThrough = woensdag 11 nov
    expect(d.closedThrough).toBe('2026-11-11')
  })
})
