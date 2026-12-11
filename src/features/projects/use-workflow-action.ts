import { useRef, useState } from 'react'
import { workflowError } from './workspace'
export function useWorkflowAction() {
  const lock = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<void>) {
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError('')
    try {
      await action()
    } catch (cause) {
      setError(workflowError(cause))
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return { busy, error, run }
}
