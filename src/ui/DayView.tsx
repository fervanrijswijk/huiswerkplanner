import { dayName, dayNumber, longLabel, monthShort, shortLabel } from '../domain/dates'
import { isVisible } from '../domain/planner'
import { toggleCancelled } from '../domain/actions'
import { subjectOf, TypePill, useCtx, itemTitle } from './common'
import { useDayInfo } from './WeekView'

export function DayView({ date }: { date: string }) {
  const { data, today, update, goDay, openSheet, toast } = useCtx()
  const info = useDayInfo()(date)
  const isToday = date === today
  const needsFill = date < today && !info.closed && info.tasks.length > 0
  const flags = data.items.filter((i) => isVisible(i, date < today ? '0000-00-00' : today) && i.deadline === date)

  return (
    <>
      <button className="back" onClick={() => goDay(null)}>‹ Terug naar de week</button>
      <div className="detail-title">
        {dayName(date)} {dayNumber(date)} {monthShort(date)}
        {isToday && <span className="pill">Vandaag</span>}
      </div>
      <div className="stack">
        {flags.map((i) => (
          <div className="banner open" key={i.id}>
            <span>⚑ Deadline: {subjectOf(data, i.subjectId).icon} {itemTitle(i, subjectOf(data, i.subjectId))}{i.type === 'leren' ? ' (toets)' : ''}</span>
          </div>
        ))}

        {info.closed ? (
          info.history && info.history.length > 0 ? (
            <div className="block">
              <div className="block-head"><span className="block-time">Wat je deed</span></div>
              {info.history.map((h) => (
                <div className="task" key={h.itemId}>
                  <div className="subj-ico">{subjectOf(data, h.subjectId).icon}</div>
                  <div className="task-body">
                    <div className="task-title">{subjectOf(data, h.subjectId).name}</div>
                    <div className="task-sub">{h.title}</div>
                  </div>
                  <div className="task-n">{h.done}/{h.planned}<small>gedaan</small></div>
                </div>
              ))}
            </div>
          ) : (
            <div className="card muted">{info.blocks.length ? 'Er was niets gepland of ingevuld.' : 'Geen huiswerktijd.'}</div>
          )
        ) : info.blocks.length === 0 ? (
          <div className="card muted">Geen huiswerktijd op deze dag.</div>
        ) : (
          info.blocks.map((b) => {
            const tasks = info.tasks.filter((t) => t.block.key === b.key)
            return (
              <div className={`block${b.cancelled ? ' cancelled' : ''}`} key={b.key}>
                <div className="block-head">
                  <span className="block-time">{b.start}–{b.end} <span className="muted">· {b.minutes} min</span></span>
                  <button
                    className="btn ghost small"
                    onClick={() => {
                      update((d) => toggleCancelled(d, b.key))
                      toast(b.cancelled ? 'Blok hersteld. De planning is herberekend.' : 'Blok geannuleerd. De planning is herberekend.')
                    }}
                  >
                    {b.cancelled ? 'Blok herstellen' : 'Blok annuleren'}
                  </button>
                </div>
                {b.cancelled ? (
                  <div className="muted">Dit blok vervalt. De planning is herberekend.</div>
                ) : tasks.length ? (
                  tasks.map(({ a }) => {
                    const item = data.items.find((i) => i.id === a.itemId)
                    if (!item) return null
                    const s = subjectOf(data, item.subjectId)
                    return (
                      <div className="task" key={a.itemId}>
                        <div className="subj-ico">{s.icon}</div>
                        <div className="task-body">
                          <div className="task-title">{s.name}{a.review ? ' · herhalen' : ''}{a.catchUp ? ' · inhalen' : ''}</div>
                          <div className="task-sub">{item.title ? `${item.title} · ` : ''}<TypePill type={item.type} /> deadline {shortLabel(item.deadline)}</div>
                        </div>
                        <div className="task-n">{a.units}<small>{item.unit}</small></div>
                      </div>
                    )
                  })
                ) : (
                  <div className="muted">Niets gepland. Lekker vrij.</div>
                )}
              </div>
            )
          })
        )}

        {(isToday || needsFill) && info.tasks.length > 0 && !info.closed && (
          <button className="btn block" onClick={() => openSheet({ kind: 'close', date })}>
            {isToday ? 'Klaar voor vandaag' : 'Nu invullen'}
          </button>
        )}
        {date > today && <p className="note">{longLabel(date)}: de planning kan nog veranderen als je voortgang invult.</p>}
      </div>
    </>
  )
}
