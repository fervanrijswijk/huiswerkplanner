import { useCallback, useEffect, useRef, useState } from 'react'
import type { AppData } from '../domain/types'
import type { Repository } from '../storage/repository'

type Status = 'loading' | 'ready' | 'error'

/** Houdt de app-data in het geheugen en schrijft elke wijziging weg naar de opslaglaag. */
export function useAppData(repo: Repository) {
  const [data, setData] = useState<AppData | null>(null)
  const [status, setStatus] = useState<Status>('loading')
  const [saveError, setSaveError] = useState(false)
  const latest = useRef<AppData | null>(null)

  useEffect(() => {
    let alive = true
    repo
      .load()
      .then((d) => {
        if (!alive) return
        latest.current = d
        setData(d)
        setStatus('ready')
        void repo.requestPersistence()
      })
      .catch(() => alive && setStatus('error'))
    return () => {
      alive = false
    }
  }, [repo])

  const commit = useCallback(
    (next: AppData) => {
      latest.current = next
      setData(next)
      repo.save(next).then(() => setSaveError(false), () => setSaveError(true))
    },
    [repo],
  )

  const update = useCallback(
    (fn: (d: AppData) => AppData) => {
      if (latest.current) commit(fn(latest.current))
    },
    [commit],
  )

  const replace = commit

  return { data, status, saveError, update, replace }
}
