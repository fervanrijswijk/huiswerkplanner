import { isOverdue, isVisible } from '../domain/planner'
import { longLabel } from '../domain/dates'
import { Bar, TypePill, useCtx } from './common'

export function SubjectsView() {
  const { data, today, openSheet } = useCtx()
  const groups = data.subjects
    .map((s) => ({ s, items: data.items.filter((i) => i.subjectId === s.id && isVisible(i, today)).sort((a, b) => a.deadline.localeCompare(b.deadline)) }))
    .filter((g) => g.items.length > 0)

  return (
    <>
      <h3 className="sec">Huiswerk</h3>
      {groups.length === 0 && (
        <div className="card empty"><div className="big">📚</div><p className="muted">Hier komt je huiswerk te staan. Tik op “+ Huiswerk” om te beginnen.</p></div>
      )}
      <div className="stack">
        {groups.map(({ s, items }) => (
          <div className="card" key={s.id}>
            <div className="subj-head">
              <div className="subj-ico">{s.icon}</div>
              <div className="subj-name">{s.name}</div>
            </div>
            {items.map((i) => {
              const over = isOverdue(i, today)
              return (
                <button className="item item-btn" key={i.id} onClick={() => openSheet({ kind: 'progress', itemId: i.id })} aria-label={`${i.title || s.name}, ${i.done} van ${i.total}`}>
                  <span className="item-top">
                    <span className="item-title">{i.title || s.name}</span>
                    <span className="item-meta">
                      {over ? <span className="pill todo">Nog te doen</span> : <TypePill type={i.type} />}
                      <span>{i.done} van {i.total} {i.unit}</span>
                    </span>
                  </span>
                  <Bar done={i.done} total={i.total} thin label={i.title} />
                  <span className="item-meta">
                    {over ? 'Oorspronkelijke deadline' : i.type === 'leren' ? 'Toets' : 'Deadline'} {longLabel(i.deadline)}
                  </span>
                </button>
              )
            })}
          </div>
        ))}
      </div>
      <p className="note">Maakwerk blijft hier staan tot het af is of de deadline voorbij is. Leren verdwijnt na de toets.</p>
      <button className="fab" onClick={() => openSheet({ kind: 'item' })}>+ Huiswerk</button>
    </>
  )
}
