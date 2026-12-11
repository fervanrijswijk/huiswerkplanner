import { addDays, dayName, dayNumber, longLabel, monthShort } from '../domain/dates'
import { isVisible } from '../domain/planner'
import { markItem, toggleCancelled } from '../domain/actions'
import { Bar, subjectOf, useCtx, itemTitle } from './common'
import { useDayInfo } from './WeekView'

interface Row {
  itemId: string
  subjectId: string
  title: string
  unit: string
  planned: number
  /** undefined = nog niet afgevinkt */
  done?: number
}

export function DayView({ date, home }: { date: string; home?: boolean }) {
  const { data, today, update, goDay, openSheet, toast } = useCtx()
  const dayInfo = useDayInfo()
  const info = dayInfo(date)
  // Op het startscherm: een eerdere dag waar nog iets af te vinken valt.
  const unclosed = (() => {
    if (!home) return null
    for (let d = addDays(data.closedThrough, 1); d < today; d = addDays(d, 1)) if (dayInfo(d).tasks.length > 0) return d
    return null
  })()
  const isToday = date === today
  const isFuture = date > today
  const editable = !isFuture && !info.closed
  const flags = data.items.filter((i) => isVisible(i, date < today ? '0000-00-00' : today) && i.deadline === date)

  // Rijen: afgesloten dag uit de geschiedenis, anders uit de planning.
  const rows: Row[] = []
  if (info.closed) {
    for (const h of info.history ?? []) rows.push({ itemId: h.itemId, subjectId: h.subjectId, title: h.title, unit: h.unit, planned: h.planned, done: h.done })
  } else {
    const entries = data.history[date] ?? []
    const merged = new Map<string, number>()
    for (const t of info.tasks) merged.set(t.a.itemId, (merged.get(t.a.itemId) ?? 0) + t.a.units)
    for (const [itemId, planned] of merged) {
      const item = data.items.find((i) => i.id === itemId)
      if (!item) continue
      rows.push({ itemId, subjectId: item.subjectId, title: item.title, unit: item.unit, planned, done: entries.find((e) => e.itemId === itemId)?.done })
    }
  }
  const bySubject = new Map<string, Row[]>()
  for (const r of rows) bySubject.set(r.subjectId, [...(bySubject.get(r.subjectId) ?? []), r])

  const unmarked = rows.filter((r) => r.done === undefined)
  return (
    <>
      {home ? (
        <h3 className="sec">Hoi {data.child.name}! Dit moet je vandaag doen</h3>
      ) : (
        <>
          <button className="back" onClick={() => goDay(null)}>‹ Terug naar de week</button>
          <div className="detail-title">
            {dayName(date)} {dayNumber(date)} {monthShort(date)}
            {isToday && <span className="pill">Vandaag</span>}
          </div>
        </>
      )}
      <div className="stack">
        {unclosed && (
          <div className="banner open">
            <span>Je hebt {longLabel(unclosed)} nog niet afgevinkt.</span>
            <button className="btn small" onClick={() => goDay(unclosed)}>Nu afvinken</button>
          </div>
        )}
        {flags.map((i) => (
          <div className="banner open" key={i.id}>
            <span>⚑ Deadline: {subjectOf(data, i.subjectId).icon} {itemTitle(i, subjectOf(data, i.subjectId))}{i.type === 'leren' ? ' (toets)' : ''}</span>
          </div>
        ))}

        {rows.length === 0 && (
          <div className="card muted">
            {info.closed
              ? info.blocks.length ? 'Er was niets gepland of ingevuld.' : 'Geen huiswerktijd.'
              : info.blocks.length === 0 ? 'Geen huiswerktijd op deze dag.' : info.blocks.every((b) => b.cancelled) ? 'Alle blokken zijn geannuleerd.' : 'Niets gepland. Lekker vrij.'}
          </div>
        )}

        {[...bySubject].map(([sid, list]) => {
          const s = subjectOf(data, sid)
          const planned = list.reduce((n, r) => n + r.planned, 0)
          const done = list.reduce((n, r) => n + Math.min(r.done ?? 0, r.planned), 0)
          return (
            <div className="card day-subj" key={sid}>
              <div className="subj-head">
                <div className="subj-ico">{s.icon}</div>
                <div className="subj-name">{s.name}</div>
                <div className="day-count">{done} van {planned}{isToday ? ' vandaag' : ''}</div>
              </div>
              <Bar done={done} total={planned} thin label={`${s.name}: ${done} van ${planned}`} />
              {list.map((r) => {
                const full = r.done !== undefined && r.done >= r.planned
                const name = r.title.trim() || s.name
                const body = (
                  <>
                    <span className="task-body">
                      <div className="task-title">{name}</div>
                      <div className="task-sub">{r.unit}</div>
                    </span>
                    <span className="day-count">{r.done ?? 0}/{r.planned}</span>
                  </>
                )
                return (
                  <div className={`task-row${full ? ' done' : ''}`} key={r.itemId}>
                    {editable ? (
                      <button className="task-main" onClick={() => openSheet({ kind: 'progress', itemId: r.itemId, date })}>
                        {body}
                        <span className="chev" aria-hidden="true">›</span>
                      </button>
                    ) : (
                      <div className="task-main">{body}</div>
                    )}
                  </div>
                )
              })}
            </div>
          )
        })}

        {editable && !isToday && unmarked.length > 0 && (
          <button
            className="btn ghost block"
            onClick={() => {
              update((d) => unmarked.reduce((acc, r) => markItem(acc, date, r.itemId, r.planned, 0), d))
              toast('De rest staat op niks gedaan.')
            }}
          >
            De rest: niks gedaan
          </button>
        )}
        {isFuture && rows.length > 0 && <p className="note">{longLabel(date)}: de planning kan nog veranderen als je voortgang invult.</p>}

        {!isPast(date, today) && info.blocks.every((b) => b.cancelled) && (
          <div className="add-row">
            <button className="btn small" onClick={() => openSheet({ kind: 'extra', date })}>+ Extra huiswerk</button>
          </div>
        )}

        {!home && !info.closed && info.blocks.length > 0 && (
          <details className="blocks-menu">
            <summary>Blokken</summary>
            {info.blocks.map((b) => (
              <div className="row" key={b.key}>
                <span>{b.start}–{b.end}{b.cancelled ? ' · geannuleerd' : ''}</span>
                <button
                  className="btn ghost small"
                  onClick={() => {
                    update((d) => toggleCancelled(d, b.key))
                    toast(b.cancelled ? 'Blok hersteld. De planning is herberekend.' : 'Blok geannuleerd. De planning is herberekend.')
                  }}
                >
                  {b.cancelled ? 'Herstellen' : 'Annuleren'}
                </button>
              </div>
            ))}
          </details>
        )}
      </div>
    </>
  )
}


const isPast = (date: string, today: string) => date < today
