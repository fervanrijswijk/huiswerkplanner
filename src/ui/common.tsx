import { createContext, useContext, type ReactNode } from 'react'
import type { AppData, HomeworkItem, Plan, Subject } from '../domain/types'
import { dayNameShort, dayNumber, monthShort, shortLabel } from '../domain/dates'
import { isOverdue } from '../domain/planner'

export type SheetState =
  | { kind: 'item'; itemId?: string }
  | { kind: 'progress'; itemId: string; date?: string }
  | { kind: 'subject'; subjectId?: string }
  | { kind: 'recurring' }
  | { kind: 'extra'; date?: string }
  | { kind: 'restore' }
  | null

export interface Ctx {
  data: AppData
  today: string
  plan: Plan
  update: (fn: (d: AppData) => AppData) => void
  replace: (d: AppData) => void
  openSheet: (s: SheetState) => void
  closeSheet: () => void
  anchor: string
  setAnchor: (d: string) => void
  goDay: (date: string | null) => void
  goView: (v: 'home' | 'week' | 'vakken' | 'instellingen') => void
  toast: (msg: string) => void
}

const C = createContext<Ctx | null>(null)
export const Provider = C.Provider
export function useCtx(): Ctx {
  const c = useContext(C)
  if (!c) throw new Error('Ctx ontbreekt')
  return c
}

export const subjectOf = (data: AppData, id: string): Subject =>
  data.subjects.find((s) => s.id === id) ?? { id, name: 'Onbekend vak', icon: '📚' }
export const itemTitle = (item: HomeworkItem, subject: Subject) => item.title.trim() || subject.name

export function Bar({ done, total, thin, over, label }: { done: number; total: number; thin?: boolean; over?: boolean; label?: string }) {
  return (
    <div className={`bar${thin ? ' thin' : ''}${over ? ' over' : ''}`} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
      <span style={{ width: `${total ? Math.round((done / total) * 100) : 0}%` }} />
    </div>
  )
}

export function SegBar({ items, today }: { items: HomeworkItem[]; today: string }) {
  const many = items.length > 4
  return (
    <div className="seg" role="group" aria-label="Voortgang per deadline">
      {items.map((i) => {
        const over = isOverdue(i, today)
        return (
          <div className="seg-i" key={i.id} style={{ flex: `${i.total} 1 0` }}>
            <Bar done={i.done} total={i.total} over={over} label={i.title} />
            <div className={`seg-l${over ? ' over' : ''}`}>{many ? '' : over ? 'Nog te doen' : shortLabel(i.deadline)}</div>
          </div>
        )
      })}
    </div>
  )
}

export const TypePill = ({ type }: { type: HomeworkItem['type'] }) => (
  <span className={`pill ${type === 'leren' ? 'soft' : 'line'}`}>{type === 'leren' ? 'Leren' : 'Maken'}</span>
)

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="scrim" onClick={(e) => e.target === e.currentTarget && onClose()} onKeyDown={(e) => e.key === 'Escape' && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button className="sheet-x" aria-label="Sluiten" onClick={onClose}>✕</button>
        </div>
        {children}
      </div>
    </div>
  )
}

export const dayLabel = (d: string) => (
  <>
    {dayNameShort(d)}
    <span>
      {dayNumber(d)} {monthShort(d)}
    </span>
  </>
)
