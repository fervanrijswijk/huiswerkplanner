import { addDays, dayNameShort, dayNumber, longLabel, monthShort, weekStart } from '../domain/dates'
import { buildBlocks, isVisible } from '../domain/planner'
import { subjectOf, useCtx } from './common'
import type { Assignment, Block } from '../domain/types'

/** Per datum: de blokken en de taken die de planner erin zet. */
export function useDayInfo() {
  const { data, plan } = useCtx()
  return (date: string) => {
    const blocks = buildBlocks(data, date, date)
    const tasks: { block: Block; a: Assignment }[] = []
    for (const b of blocks) for (const a of plan.assignments[b.key] ?? []) tasks.push({ block: b, a })
    const closed = date <= data.closedThrough
    return { blocks, tasks, closed, history: data.history[date] }
  }
}

export function WeekView() {
  const { data, today, plan, goDay, goView, openSheet, anchor, setAnchor } = useCtx()
  const dayInfo = useDayInfo()
  const ws = weekStart(anchor)
  const days = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(ws, i))

  const needsFill = (d: string) => {
    const info = dayInfo(d)
    return d < today && !info.closed && info.tasks.length > 0
  }
  const unclosed = (() => {
    for (let d = addDays(data.closedThrough, 1); d < today; d = addDays(d, 1)) if (needsFill(d)) return d
    return null
  })()

  const noBlocks = data.schedule.length === 0 && data.extraBlocks.length === 0
  const visibleItems = data.items.filter((i) => isVisible(i, today))

  return (
    <>
      {plan.warnings.map((w) => (
        <div className="banner warn" key={w.id}>
          <span>
            {subjectOf(data, w.subjectId).icon} {w.title || subjectOf(data, w.subjectId).name}: geen tijdsblok meer vóór {longLabel(w.deadline)}. Voeg een extra blok toe.
          </span>
          <button className="btn small" onClick={() => goView('instellingen')}>Naar instellingen</button>
        </div>
      ))}
      {unclosed && (
        <div className="banner open">
          <span>Je hebt {longLabel(unclosed)} nog niet ingevuld.</span>
          <button className="btn small" onClick={() => openSheet({ kind: 'close', date: unclosed })}>Nu invullen</button>
        </div>
      )}
      {noBlocks && (
        <div className="banner open">
          <span>Stel eerst je tijdsblokken in, dan kan de planner het huiswerk verdelen.</span>
          <button className="btn small" onClick={() => goView('instellingen')}>Tijdsblokken instellen</button>
        </div>
      )}
      {!noBlocks && visibleItems.length === 0 && (
        <div className="card empty">
          <div className="big">🎒</div>
          <p className="muted">Nog geen huiswerk. Tik op “+ Huiswerk” om te beginnen.</p>
        </div>
      )}

      <div className="weeknav">
        <button className="round" aria-label="Vorige week" onClick={() => setAnchor(addDays(anchor, -7))}>‹</button>
        <h2>
          {ws === weekStart(today) ? 'Deze week' : 'Week van'} · {dayNumber(days[0])} {monthShort(days[0])} – {dayNumber(days[6])} {monthShort(days[6])}
        </h2>
        <button className="round" aria-label="Volgende week" onClick={() => setAnchor(addDays(anchor, 7))}>›</button>
      </div>

      <div className="days">
        {days.map((d) => {
          const info = dayInfo(d)
          const flags = data.items.filter((i) => isVisible(i, d < today ? '0000-00-00' : today) && i.deadline === d)
          const isToday = d === today
          const live = info.blocks.filter((b) => !b.cancelled)
          const perSubject = new Map<string, number>()
          for (const t of info.tasks) {
            const it = data.items.find((i) => i.id === t.a.itemId)
            if (it) perSubject.set(it.subjectId, (perSubject.get(it.subjectId) ?? 0) + t.a.units)
          }
          const free = info.blocks.length === 0 && flags.length === 0
          return (
            <button key={d} className={`day${isToday ? ' today' : ''}${free ? ' free' : ''}`} onClick={() => goDay(d)} aria-label={longLabel(d)}>
              <div className="day-head">
                <div className="day-name">
                  {dayNameShort(d)}
                  <span>{dayNumber(d)} {monthShort(d)}</span>
                </div>
                {isToday ? <span className="pill">Vandaag</span> : needsFill(d) ? <span className="pill todo">Nog invullen</span> : null}
              </div>
              {info.closed ? (
                info.history && info.history.length > 0 ? (
                  <div className="chips">
                    {info.history.map((h) => (
                      <span className="chip" key={h.itemId}>
                        <i>{subjectOf(data, h.subjectId).icon}</i>
                        {h.done}/{h.planned}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="muted">{info.blocks.length ? 'Niets ingevuld' : 'Vrij'}</span>
                )
              ) : info.blocks.length === 0 ? (
                <span className="muted">Geen huiswerktijd</span>
              ) : (
                <>
                  {info.blocks.map((b) => (
                    <div className="time" key={b.key}>{b.start}–{b.end}{b.cancelled ? ' · geannuleerd' : ''}</div>
                  ))}
                  {live.length > 0 && (
                    <div className="chips">
                      {perSubject.size ? [...perSubject].map(([sid, n]) => (
                        <span className="chip" key={sid}><i>{subjectOf(data, sid).icon}</i>{n}</span>
                      )) : <span className="muted">Niets gepland</span>}
                    </div>
                  )}
                </>
              )}
              {flags.map((i) => (
                <div className="flag" key={i.id}>⚑ Deadline {subjectOf(data, i.subjectId).name}{i.type === 'leren' ? ' (toets)' : ''}</div>
              ))}
            </button>
          )
        })}
      </div>
      <button className="fab" onClick={() => openSheet({ kind: 'item' })}>+ Huiswerk</button>
    </>
  )
}
