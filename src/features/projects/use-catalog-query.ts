import { useEffect, useState } from 'react'

export function useCatalogQuery<T>(load: (signal: AbortSignal) => Promise<T>) {
  const [attempt, setAttempt] = useState(0)
  const [settled, setSettled] = useState<{
    load: typeof load
    attempt: number
    result: { status: 'ready'; data: T } | { status: 'error' }
  }>()

  useEffect(() => {
    const controller = new AbortController()
    void load(controller.signal).then(
      (data) => {
        if (!controller.signal.aborted)
          setSettled({ load, attempt, result: { status: 'ready', data } })
      },
      () => {
        if (!controller.signal.aborted)
          setSettled({ load, attempt, result: { status: 'error' } })
      },
    )
    return () => controller.abort()
  }, [load, attempt])

  return {
    result:
      settled?.load === load && settled.attempt === attempt
        ? settled.result
        : ({ status: 'loading' } as const),
    retry: () => setAttempt((value) => value + 1),
  }
}
