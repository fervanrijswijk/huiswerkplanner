import { dismissItem } from '../domain/actions'
import { isOverdue, isVisible } from '../domain/planner'
import { longLabel } from '../domain/dates'
import { Bar, SegBar, TypePill, useCtx } from './common'

export function SubjectsView() {
  const { data, today, update, openSheet, toast } = useCtx()
  const groups = data.subjects
    .map((s) => ({ s, items: data.items.filter((i) => i.subjectId === s.id && isVisible(i, today)).sort((a, b) => a.deadline.localeCompare(b.deadline)) }))
    .filter((g) => g.items.length > 0)

  return (
    <>
      <h3 className="sec">Mijn vakken</h3>
      {groups.length === 0 && (
        <div className="card empty"><div className="big">📚</div><p className="muted">Hier komt je voortgang per vak zodra je huiswerk toevoegt.</p></div>
      )}
      <div className="stack">
        {groups.map(({ s, items }) => {
          const done = items.reduce((n, i) => n + i.done, 0)
          const total = items.reduce((n, i) => n + i.total, 0)
          return (
            <div className="card" key={s.id}>
              <div className="subj-head">
                <div className="subj-ico">{s.icon}</div>
                <div className="subj-name">{s.name}</div>
                <div className="subj-count">{done}/{total}</div>
              </div>
              <SegBar items={items} today={today} />
              {items.map((i) => {
                const over = isOverdue(i, today)
                return (
                  <div className="item" key={i.id}>
                    <div className="item-top">
                      <span className="item-title">{i.title || s.name}</span>
                      <span className="item-meta">
                        {over ? <span className="pill todo">Nog te doen</span> : <TypePill type={i.type} />}
                        <span>{i.done} van {i.total} {i.unit}</span>
                      </span>
                    </div>
                    <Bar done={i.done} total={i.total} thin label={i.title} />
                    <div className="item-meta">
                      {over ? 'Oorspronkelijke deadline' : i.type === 'leren' ? 'Toets' : 'Deadline'} {longLabel(i.deadline)}
                      {i.type === 'leren' ? ` · ${i.perWeek ?? 2}× per week oefenen` : ''}
                    </div>
                    <div className="item-actions">
                      <button className="btn ghost small" onClick={() => openSheet({ kind: 'item', itemId: i.id })}>{over ? 'Nieuwe deadline' : 'Bewerken'}</button>
                      {over && (
                        <button className="btn ghost small" onClick={() => { update((d) => dismissItem(d, i.id)); toast('Item verwijderd uit de planning.') }}>Niet meer nodig</button>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
      <p className="note">Maakwerk blijft hier staan tot het af is of de deadline voorbij is. Leren verdwijnt na de toets.</p>
      <button className="fab" onClick={() => openSheet({ kind: 'item' })}>+ Huiswerk</button>
    </>
  )
}
