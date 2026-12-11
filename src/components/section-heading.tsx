import type { ReactNode } from 'react'

type SectionHeadingProps = {
  id: string
  title: string
  eyebrow?: string
  description?: string
  action?: ReactNode
}

export function SectionHeading({
  id,
  title,
  eyebrow,
  description,
  action,
}: SectionHeadingProps) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-x-6 gap-y-4 sm:mb-9">
      <div>
        {eyebrow && (
          <p className="mb-2 text-xs font-semibold tracking-[.15em] text-accent uppercase">
            {eyebrow}
          </p>
        )}
        <h2
          id={id}
          className="text-3xl font-semibold tracking-[-.04em] text-primary sm:text-4xl"
        >
          {title}
        </h2>
        {description && (
          <p className="mt-3 max-w-2xl leading-relaxed text-muted-foreground">
            {description}
          </p>
        )}
      </div>
      {action}
    </div>
  )
}
