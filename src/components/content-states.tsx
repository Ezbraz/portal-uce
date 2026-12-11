import { CircleAlert, FolderOpen, LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'
import { Button } from '@/components/ui/button'

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-xl border border-dashed bg-card p-6 text-center sm:p-10">
      <FolderOpen
        aria-hidden="true"
        className="mx-auto mb-3 size-6 text-secondary"
      />
      <p className="text-lg font-semibold text-primary">{title}</p>
      <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-muted-foreground">
        {description}
      </p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}

export function LoadingState({
  label = 'Carregando conteúdo…',
}: {
  label?: string
}) {
  return (
    <div
      role="status"
      className="flex min-h-28 items-center justify-center gap-2 text-sm text-muted-foreground"
    >
      <LoaderCircle
        aria-hidden="true"
        className="size-5 text-secondary motion-safe:animate-spin"
      />
      {label}
    </div>
  )
}

export function ErrorState({
  title,
  description,
  onRetry,
}: {
  title: string
  description: string
  onRetry?: () => void
}) {
  return (
    <div className="rounded-xl border bg-card p-6">
      <div role="alert" className="flex gap-3">
        <CircleAlert
          aria-hidden="true"
          className="mt-0.5 size-5 shrink-0 text-destructive"
        />
        <div>
          <p className="font-semibold text-primary">{title}</p>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      {onRetry && (
        <Button
          type="button"
          variant="outline"
          className="mt-4 h-11"
          onClick={onRetry}
        >
          Tentar novamente
        </Button>
      )}
    </div>
  )
}
