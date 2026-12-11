import { useState, type ReactNode } from 'react'
import { addDays } from '../domain/dates'
import { addExtraBlock, addItem, addRecurringBlock, addSubject, advanceIdleDays, dismissItem, markItem, setItemDone, updateItem, updateSubject } from '../domain/actions'
import { isOverdue, remaining } from '../domain/planner'
import { WEEKDAY_NAMES, longLabel } from '../domain/dates'
import type { HomeworkItem, ItemType } from '../domain/types'
import { Sheet, itemTitle, subjectOf, useCtx } from './common'
import { useDayInfo } from './WeekView'

const Field = ({ label, children, htmlFor }: { label: string; children: ReactNode; htmlFor?: string }) => (
  <div className="field">
    {htmlFor ? <label htmlFor={htmlFor}>{label}</label> : <span className="lbl">{label}</span>}
    {children}
  </div>
)

/* ---------- voortgang van één item (dag en Mijn huiswerk) ---------- */
export function ProgressSheet({ itemId, date }: { itemId: string; date?: string }) {
  const { data, today, update, openSheet, closeSheet, toast } = useCtx()
  const info = useDayInfo()(date ?? today)
  const item = data.items.find((i) => i.id === itemId)
  const entry = date ? data.history[date]?.find((e) => e.itemId === itemId) : undefined
  const planned = info.tasks.filter((t) => t.a.itemId === itemId).reduce((n, t) => n + t.a.units, 0)
  const [val, setVal] = useState(date ? (entry?.done ?? planned) : (item?.done ?? 0))
  if (!item) return null
  const s = subjectOf(data, item.subjectId)
  const max = date ? remaining(item) + (entry?.done ?? 0) : item.total
  const set = (v: number) => setVal(Math.max(0, Math.min(max, v)))

  function save() {
    if (date) update((d) => markItem(d, date, itemId, planned, val))
    else update((d) => setItemDone(d, itemId, val))
    closeSheet()
    toast('Opgeslagen.')
  }

  return (
    <Sheet title={`${s.icon} ${itemTitle(item, s)}`} onClose={closeSheet}>
      <div className="muted">
        {item.type === 'leren' ? 'Leren, toets' : 'Maken, deadline'} {longLabel(item.deadline)}
      </div>
      <div className="task">
        <div className="task-body">
          <div className="task-title">{date ? 'Vandaag gedaan' : 'Totaal af'}</div>
          <div className="task-sub">{date ? `doel: ${planned} ${item.unit}` : `van ${item.total} ${item.unit}`}</div>
        </div>
        <div className="step">
          <button aria-label="Minder" onClick={() => set(val - 1)}>−</button>
          <output>{date ? `${val}/${planned}` : val}</output>
          <button aria-label="Meer" onClick={() => set(val + 1)}>+</button>
        </div>
      </div>
      {date && <div className="muted">Totaal: {item.done} van {item.total} {item.unit}</div>}
      <div className="sheet-actions">
        {!date && <button className="btn ghost" onClick={() => set(item.total)}>Alles af</button>}
        <button className="btn" onClick={save}>Opslaan</button>
      </div>
      {!date && (
        <div className="sheet-actions">
          <button className="btn ghost small" onClick={() => openSheet({ kind: 'item', itemId })}>Bewerken</button>
          {isOverdue(item, today) && (
            <button className="btn ghost small" onClick={() => { update((d) => dismissItem(d, itemId)); closeSheet(); toast('Item verwijderd uit de planning.') }}>Niet meer nodig</button>
          )}
        </div>
      )}
    </Sheet>
  )
}

/* ---------- huiswerk toevoegen of bewerken ---------- */
export function ItemSheet({ itemId }: { itemId?: string }) {
  const { data, today, update, closeSheet, toast } = useCtx()
  const existing: HomeworkItem | undefined = itemId ? data.items.find((i) => i.id === itemId) : undefined
  const [subjectId, setSubjectId] = useState(existing?.subjectId ?? data.subjects[0]?.id ?? '')
  const [title, setTitle] = useState(existing?.title ?? '')
  const [type, setType] = useState<ItemType>(existing?.type ?? 'maken')
  const [unit, setUnit] = useState(existing?.unit ?? 'opdrachten')
  const [total, setTotal] = useState(String(existing?.total ?? ''))
  const [deadline, setDeadline] = useState(existing?.deadline ?? addDays(today, 7))
  const [perWeek, setPerWeek] = useState(String(existing?.perWeek ?? 2))
  const [error, setError] = useState('')

  function save() {
    const n = Number(total)
    if (!subjectId) return setError('Kies eerst een vak. Voeg er een toe bij Instellingen.')
    if (!Number.isInteger(n) || n < 1 || n > 500) return setError('Vul een aantal in tussen 1 en 500.')
    if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) return setError('Kies een deadline.')
    if (type === 'leren' && !(Number(perWeek) >= 1 && Number(perWeek) <= 7)) return setError('Kies 1 tot 7 sessies per week.')
    const fields = { subjectId, title: title.trim(), type, unit, total: n, deadline, perWeek: type === 'leren' ? Number(perWeek) : undefined }
    if (existing) update((d) => updateItem(d, existing.id, fields))
    else update((d) => addItem(advanceIdleDays(d, today), fields))
    closeSheet()
    toast(existing ? 'Opgeslagen. De planning is herberekend.' : 'Huiswerk toegevoegd en ingepland.')
  }

  return (
    <Sheet title={existing ? 'Huiswerk bewerken' : 'Nieuw huiswerk'} onClose={closeSheet}>
      <Field label="Vak" htmlFor="f-vak">
        <select id="f-vak" className="input" value={subjectId} onChange={(e) => setSubjectId(e.target.value)}>
          {data.subjects.map((s) => <option key={s.id} value={s.id}>{s.icon} {s.name}</option>)}
        </select>
      </Field>
      <Field label="Omschrijving (mag leeg)" htmlFor="f-titel">
        <input id="f-titel" className="input" value={title} maxLength={80} placeholder="Bijv. Blok 4 les 3 t/m 5" onChange={(e) => setTitle(e.target.value)} />
      </Field>
      <Field label="Wat voor huiswerk?">
        <div className="seg-choice">
          <button aria-pressed={type === 'maken'} onClick={() => setType('maken')}>Maken</button>
          <button aria-pressed={type === 'leren'} onClick={() => setType('leren')}>Leren (toets)</button>
        </div>
      </Field>
      <Field label="Hoeveel?">
        <div className="seg-choice">
          <button aria-pressed={unit === 'opdrachten'} onClick={() => setUnit('opdrachten')}>Opdrachten</button>
          <button aria-pressed={unit === "pagina's"} onClick={() => setUnit("pagina's")}>Pagina's</button>
        </div>
      </Field>
      <Field label={`Aantal ${unit}`} htmlFor="f-aantal">
        <input id="f-aantal" className="input" type="number" inputMode="numeric" min={1} max={500} value={total} onChange={(e) => setTotal(e.target.value)} />
      </Field>
      <Field label={type === 'leren' ? 'Datum van de toets' : 'Deadline'} htmlFor="f-deadline">
        <input id="f-deadline" className="input" type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
      </Field>
      {type === 'leren' && (
        <Field label="Hoe vaak per week wil je oefenen?" htmlFor="f-week">
          <input id="f-week" className="input" type="number" inputMode="numeric" min={1} max={7} value={perWeek} onChange={(e) => setPerWeek(e.target.value)} />
        </Field>
      )}
      {error && <div className="err" role="alert">{error}</div>}
      <div className="sheet-actions">
        <button className="btn ghost" onClick={() => closeSheet()}>Annuleren</button>
        <button className="btn" onClick={save}>Opslaan</button>
      </div>
    </Sheet>
  )
}

/* ---------- vak toevoegen of bewerken ---------- */
export function SubjectSheet({ subjectId }: { subjectId?: string }) {
  const { data, update, closeSheet, toast } = useCtx()
  const existing = subjectId ? data.subjects.find((s) => s.id === subjectId) : undefined
  const [name, setName] = useState(existing?.name ?? '')
  const [icon, setIcon] = useState(existing?.icon ?? '📚')
  const [error, setError] = useState('')
  const ICONS = ['📚', '🔢', '✏️', '🔤', '📖', '🌍', '🔬', '🎨', '🎵', '🗣️', '🧮', '🏛️']

  function save() {
    if (!name.trim()) return setError('Geef het vak een naam.')
    if (existing) update((d) => updateSubject(d, existing.id, { name: name.trim(), icon }))
    else update((d) => addSubject(d, { name: name.trim(), icon }))
    closeSheet()
    toast('Vak opgeslagen.')
  }
  return (
    <Sheet title={existing ? 'Vak bewerken' : 'Nieuw vak'} onClose={closeSheet}>
      <Field label="Naam" htmlFor="f-naam">
        <input id="f-naam" className="input" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
      </Field>
      <Field label="Icoon">
        <div className="seg-choice">
          {ICONS.map((i) => <button key={i} aria-pressed={icon === i} aria-label={`Icoon ${i}`} style={{ flex: '0 0 56px', fontSize: 24 }} onClick={() => setIcon(i)}>{i}</button>)}
        </div>
      </Field>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="sheet-actions">
        <button className="btn ghost" onClick={() => closeSheet()}>Annuleren</button>
        <button className="btn" onClick={save}>Opslaan</button>
      </div>
    </Sheet>
  )
}

/* ---------- tijdsblokken ---------- */
export function RecurringSheet() {
  const { update, closeSheet, toast } = useCtx()
  const [weekday, setWeekday] = useState(0)
  const [start, setStart] = useState('16:00')
  const [minutes, setMinutes] = useState('45')
  const [error, setError] = useState('')

  function save() {
    const m = Number(minutes)
    if (!/^\d{2}:\d{2}$/.test(start)) return setError('Kies een starttijd.')
    if (!Number.isInteger(m) || m < 5 || m > 240) return setError('Kies een duur tussen 5 en 240 minuten.')
    update((d) => addRecurringBlock(d, { weekday, start, minutes: m }))
    closeSheet()
    toast('Tijdsblok toegevoegd.')
  }
  return (
    <Sheet title="Nieuw tijdsblok (elke week)" onClose={closeSheet}>
      <Field label="Dag" htmlFor="f-dag">
        <select id="f-dag" className="input" value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
          {WEEKDAY_NAMES.map((n, i) => <option key={n} value={i}>{n}</option>)}
        </select>
      </Field>
      <Field label="Starttijd" htmlFor="f-start"><input id="f-start" className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
      <Field label="Duur in minuten" htmlFor="f-min"><input id="f-min" className="input" type="number" inputMode="numeric" min={5} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Field>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="sheet-actions">
        <button className="btn ghost" onClick={() => closeSheet()}>Annuleren</button>
        <button className="btn" onClick={save}>Opslaan</button>
      </div>
    </Sheet>
  )
}

export function ExtraSheet({ date: initial }: { date?: string }) {
  const { today, update, closeSheet, toast } = useCtx()
  const [date, setDate] = useState(initial && initial >= today ? initial : today)
  const [start, setStart] = useState('16:00')
  const [minutes, setMinutes] = useState('45')
  const [error, setError] = useState('')

  function save() {
    const m = Number(minutes)
    if (!date || date < today) return setError('Kies een datum vanaf vandaag.')
    if (!/^\d{2}:\d{2}$/.test(start)) return setError('Kies een starttijd.')
    if (!Number.isInteger(m) || m < 5 || m > 240) return setError('Kies een duur tussen 5 en 240 minuten.')
    update((d) => addExtraBlock(d, { date, start, minutes: m }))
    closeSheet()
    toast('Extra blok toegevoegd. De planning is herberekend.')
  }
  return (
    <Sheet title="Extra blok" onClose={closeSheet}>
      <Field label="Datum" htmlFor="f-edate"><input id="f-edate" className="input" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} /></Field>
      <Field label="Starttijd" htmlFor="f-estart"><input id="f-estart" className="input" type="time" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
      <Field label="Duur in minuten" htmlFor="f-emin"><input id="f-emin" className="input" type="number" inputMode="numeric" min={5} max={240} value={minutes} onChange={(e) => setMinutes(e.target.value)} /></Field>
      {error && <div className="err" role="alert">{error}</div>}
      <div className="sheet-actions">
        <button className="btn ghost" onClick={() => closeSheet()}>Annuleren</button>
        <button className="btn" onClick={save}>Opslaan</button>
      </div>
    </Sheet>
  )
}
