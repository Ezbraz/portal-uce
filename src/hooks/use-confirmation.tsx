import { AlertDialog } from 'radix-ui'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'

type Confirmation = { title: string; description: string; action: string }

export function useConfirmation() {
  const [details, setDetails] = useState<Confirmation>()
  const pending = useRef<((value: boolean) => void) | null>(null)
  const trigger = useRef<HTMLElement | null>(null)

  useEffect(() => () => pending.current?.(false), [])

  function finish(value: boolean) {
    const resolve = pending.current
    pending.current = null
    setDetails(undefined)
    resolve?.(value)
  }

  function confirm(options: Confirmation) {
    if (pending.current) return Promise.resolve(false)
    trigger.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null
    setDetails(options)
    return new Promise<boolean>((resolve) => {
      pending.current = resolve
    })
  }

  const dialog = (
    <AlertDialog.Root
      open={Boolean(details)}
      onOpenChange={(open) => {
        if (!open) finish(false)
      }}
    >
      {details && (
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-black/50" />
          <AlertDialog.Content
            className="fixed top-1/2 left-1/2 z-50 grid max-h-[90dvh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-xl border bg-card p-5 shadow-surface sm:p-6"
            onCloseAutoFocus={(event) => {
              event.preventDefault()
              const active = trigger.current
              if (active?.isConnected && !active.matches(':disabled'))
                active.focus()
              else
                document
                  .getElementById('conteudo')
                  ?.focus({ preventScroll: true })
            }}
          >
            <AlertDialog.Title className="text-lg font-semibold text-primary">
              {details.title}
            </AlertDialog.Title>
            <AlertDialog.Description className="text-sm text-muted-foreground">
              {details.description}
            </AlertDialog.Description>
            <div className="flex flex-wrap justify-end gap-2">
              <AlertDialog.Cancel asChild>
                <Button type="button" variant="outline" className="h-11">
                  Cancelar
                </Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button
                  type="button"
                  className="h-11"
                  onClick={() => finish(true)}
                >
                  {details.action}
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      )}
    </AlertDialog.Root>
  )
  return { confirm, dialog }
}
