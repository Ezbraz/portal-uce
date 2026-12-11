import type { ReactNode } from 'react'

type PageHeaderProps = {
  title: string
  description?: string
  eyebrow?: string
  action?: ReactNode
}

export function PageHeader({
  title,
  description,
  eyebrow,
  action,
}: PageHeaderProps) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-5">
      <div className="min-w-0 wrap-anywhere">
        {eyebrow && (
          <p className="mb-3 text-xs font-semibold tracking-[.15em] text-accent uppercase">
            {eyebrow}
          </p>
        )}
        <h1 className="text-4xl font-semibold tracking-[-.045em] text-primary sm:text-5xl">
          {title}
        </h1>
        {description && (
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground sm:text-lg">
            {description}
          </p>
        )}
      </div>
      {action}
    </header>
  )
}
