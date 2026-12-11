import { useRef } from 'react'
import { addMinutes, dayNameOf, longLabel } from '../domain/dates'
import { canDeleteSubject, deleteSubject, parseBackup, removeRecurringBlock, toggleCancelled } from '../domain/actions'
import { useCtx } from './common'

export function SettingsView() {
  const { data, today, update, replace, openSheet, toast } = useCtx()
  const fileRef = useRef<HTMLInputElement>(null)
  const schedule = [...data.schedule].sort((a, b) => a.weekday - b.weekday || a.start.localeCompare(b.start))
  const cancelled = data.cancelled.filter((k) => k.slice(0, 10) >= today).sort()

  function exportBackup() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `huiswerkplanner-back-up-${today}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    toast('Back-up gemaakt.')
  }

  async function importBackup(file: File) {
    try {
      const restored = parseBackup(await file.text())
      replace(restored)
      toast('Back-up teruggezet.')
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Terugzetten is niet gelukt.')
    }
  }

  return (
    <>
      <h3 className="sec">Instellingen</h3>
      <div className="two">
        <div className="stack">
          <div className="card">
            <h3>Mijn vakken</h3>
            <div style={{ marginTop: 6 }}>
              {data.subjects.map((s) => (
                <div className="row" key={s.id}>
                  <span><span style={{ fontSize: 24 }}>{s.icon}</span> <b>{s.name}</b></span>
                  <span className="icon-actions">
                    <button className="icon-btn" aria-label={`${s.name} bewerken`} title="Bewerken" onClick={() => openSheet({ kind: 'subject', subjectId: s.id })}>✏️</button>
                    <button
                      className="icon-btn"
                      aria-label={`${s.name} verwijderen`}
                      title={canDeleteSubject(data, s.id) ? 'Verwijderen' : 'Dit vak heeft nog huiswerk'}
                      disabled={!canDeleteSubject(data, s.id)}
                      onClick={() => { update((d) => deleteSubject(d, s.id)); toast('Vak verwijderd.') }}
                    >🗑️</button>
                  </span>
                </div>
              ))}
            </div>
            <div className="add-row">
              <button className="btn small" onClick={() => openSheet({ kind: 'subject' })}>+ Vak toevoegen</button>
            </div>
          </div>
        </div>

        <div className="stack">
          <div className="card">
            <h3>Weekrooster</h3>
            <div style={{ marginTop: 6 }}>
              {schedule.length === 0 && <p className="muted">Nog geen tijdsblokken. Voeg je vaste huiswerktijden toe.</p>}
              {schedule.map((r) => (
                <div className="row" key={r.id}>
                  <span>
                    <b>{dayNameOf(r.weekday)}</b> {r.start}–{addMinutes(r.start, r.minutes)} · {r.minutes} min
                    <small className="muted block-sub">elke week</small>
                  </span>
                  <button className="icon-btn" aria-label={`${dayNameOf(r.weekday)} ${r.start} verwijderen`} title="Verwijderen" onClick={() => { update((d) => removeRecurringBlock(d, r.id)); toast('Tijdsblok verwijderd.') }}>🗑️</button>
                </div>
              ))}
            </div>
            <div className="add-row">
              <button className="btn small" onClick={() => openSheet({ kind: 'recurring' })}>+ Tijdsblok</button>
            </div>
          </div>

          <div className="card">
            <h3>Geannuleerde blokken</h3>
            <div style={{ marginTop: 6 }}>
              {cancelled.length === 0 && <p className="muted">Geen. Annuleer een blok in de dagweergave.</p>}
              {cancelled.map((k) => (
                <div className="row" key={k}>
                  <span>{longLabel(k.slice(0, 10))} {k.slice(11)}</span>
                  <button className="btn ghost small" onClick={() => { update((d) => toggleCancelled(d, k)); toast('Blok hersteld. De planning is herberekend.') }}>Herstellen</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      <h3 className="sec">Gegevens</h3>
      <div className="card">
        <h3>Back-up</h3>
        <p className="muted" style={{ margin: '6px 0 12px' }}>Je gegevens staan alleen op dit toestel. Maak af en toe een back-up.</p>
        <div className="item-actions">
          <button className="btn small" onClick={exportBackup}>Back-up maken</button>
          <button className="btn ghost small" onClick={() => fileRef.current?.click()}>Back-up terugzetten</button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              e.target.value = ''
              if (f) void importBackup(f)
            }}
          />
        </div>
        <p className="note">Terugzetten vervangt alles op dit toestel door de inhoud van de back-up.</p>
      </div>
    </>
  )
}
