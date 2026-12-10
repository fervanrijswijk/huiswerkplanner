import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { advanceIdleDays, createInitialData } from '../domain/actions'
import { longLabel, todayISO } from '../domain/dates'
import { plan as makePlan } from '../domain/planner'
import type { Repository } from '../storage/repository'
import { Provider, type Ctx, type SheetState } from './common'
import { useAppData } from './useAppData'
import { WeekView } from './WeekView'
import { DayView } from './DayView'
import { SubjectsView } from './SubjectsView'
import { SettingsView } from './SettingsView'
import { CloseSheet, ExtraSheet, ItemSheet, RecurringSheet, SubjectSheet } from './Sheets'

type View = 'week' | 'vakken' | 'instellingen'

function useToday() {
  const [today, setToday] = useState(() => todayISO())
  useEffect(() => {
    const tick = () => setToday((t) => (todayISO() === t ? t : todayISO()))
    const id = setInterval(tick, 60_000)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [])
  return today
}

export function App({ repo }: { repo: Repository }) {
  const { data, status, saveError, update, replace } = useAppData(repo)
  const today = useToday()

  if (status === 'loading') return <div className="app"><p className="muted" style={{ paddingTop: 40 }}>Laden…</p></div>
  if (status === 'error') {
    return (
      <div className="app">
        <div className="banner error" role="alert" style={{ marginTop: 40 }}>
          <span>De opgeslagen gegevens konden niet worden geladen. Sluit de app en probeer het opnieuw. Gebruik je een privévenster, dan kan de browser niets opslaan.</span>
        </div>
      </div>
    )
  }
  if (!data) return <Onboarding onStart={(name) => replace(createInitialData(name, today))} />
  return <Main data={data} today={today} saveError={saveError} update={update} replace={replace} />
}

function Onboarding({ onStart }: { onStart: (name: string) => void }) {
  const [name, setName] = useState('')
  return (
    <div className="app onboard">
      <h1>Hoi! Hoe heet je?</h1>
      <input className="input" aria-label="Je naam" value={name} maxLength={30} autoFocus onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && name.trim() && onStart(name.trim())} />
      <button className="btn block" disabled={!name.trim()} onClick={() => onStart(name.trim())}>Start</button>
      <p className="note">Je gegevens blijven op dit toestel.</p>
    </div>
  )
}

interface Nav {
  view: View
  day: string | null
  sheet: SheetState
  /** Diepte in de eigen geschiedenis; 0 = eerste scherm. */
  idx: number
}
const VIEWS: View[] = ['week', 'vakken', 'instellingen']

/** Leest de navigatiestatus uit de browsergeschiedenis (bijv. na herladen). Een open sheet wordt niet hersteld. */
function readNav(state: unknown): Nav {
  const s = (state ?? {}) as Partial<Nav>
  return {
    view: VIEWS.includes(s.view as View) ? (s.view as View) : 'week',
    day: typeof s.day === 'string' ? s.day : null,
    sheet: null,
    idx: typeof s.idx === 'number' ? s.idx : 0,
  }
}

function Main({ data, today, saveError, update, replace }: Pick<Ctx, 'data' | 'today' | 'update' | 'replace'> & { saveError: boolean }) {
  const [nav, setNav] = useState<Nav>(() => readNav(history.state))
  const [anchor, setAnchor] = useState(today)
  const [toastMsg, setToastMsg] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const pendingWeek = useRef(false)

  // De terugknop van Android (en de browser) loopt via de geschiedenis: scherm, dag en sheet zijn elk een stap.
  useEffect(() => {
    history.replaceState(nav, '')
    const onPop = (e: PopStateEvent) => {
      const n = readNav(e.state)
      setNav(n)
      if (pendingWeek.current) {
        pendingWeek.current = false
        if (n.day) history.back() // sheet is dicht, nu ook de dag verlaten
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const push = (next: Omit<Nav, 'idx'>) => {
    const n = { ...next, idx: nav.idx + 1 }
    history.pushState(n, '')
    setNav(n)
  }

  // Dagen in het verleden zonder taken hoeven niet ingevuld te worden: schuif de planning door.
  useEffect(() => {
    const next = advanceIdleDays(data, today)
    if (next !== data) update(() => next)
  }, [data, today, update])

  const plan = useMemo(() => makePlan(data, today), [data, today])
  const toast = useCallback((msg: string) => {
    setToastMsg(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setToastMsg(null), 2600)
  }, [])

  const closeSheet = () => {
    if (nav.sheet) history.back()
  }

  const ctx: Ctx = {
    data, today, plan, update, replace, toast, anchor, setAnchor,
    openSheet: (sheet) => (sheet ? push({ view: nav.view, day: nav.day, sheet }) : closeSheet()),
    closeSheet,
    finishDay: () => {
      pendingWeek.current = true
      closeSheet()
    },
    goDay: (date) => {
      if (date) push({ view: 'week', day: date, sheet: null })
      else if (nav.idx > 0) history.back()
      else setNav({ ...nav, day: null })
    },
    goView: (view) => push({ view, day: null, sheet: null }),
  }
  const { view, day, sheet } = nav

  const tab = (v: View, label: string) => (
    <button key={v} aria-current={view === v && !day ? 'page' : undefined} onClick={() => ctx.goView(v)}>{label}</button>
  )

  return (
    <Provider value={ctx}>
      <div className="app">
        <header className="top">
          <div className="hello">
            <small>{longLabel(today).replace(/^./, (c) => c.toUpperCase())}</small>
            Hoi {data.child.name}!
          </div>
        </header>
        {saveError && (
          <div className="banner error" role="alert">
            <span>Opslaan is niet gelukt. Maak een back-up bij Instellingen en probeer het opnieuw.</span>
          </div>
        )}
        {day ? <DayView date={day} /> : view === 'week' ? <WeekView /> : view === 'vakken' ? <SubjectsView /> : <SettingsView />}
      </div>
      <nav className="tabs" aria-label="Hoofdmenu">
        {tab('week', 'Mijn week')}
        {tab('vakken', 'Mijn vakken')}
        {tab('instellingen', 'Instellingen')}
      </nav>
      {sheet?.kind === 'close' && <CloseSheet date={sheet.date} />}
      {sheet?.kind === 'item' && <ItemSheet itemId={sheet.itemId} />}
      {sheet?.kind === 'subject' && <SubjectSheet subjectId={sheet.subjectId} />}
      {sheet?.kind === 'recurring' && <RecurringSheet />}
      {sheet?.kind === 'extra' && <ExtraSheet />}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </Provider>
  )
}
