import { ChevronRight } from 'lucide-react'
import { Link } from 'react-router'

type Breadcrumb = { label: string; to?: string }

export function Breadcrumbs({ items }: { items: readonly Breadcrumb[] }) {
  return (
    <nav aria-label="Caminho da página" className="mb-6">
      <ol className="flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
        {items.map(({ label, to }, index) => (
          <li
            key={label}
            className="flex min-w-0 items-center gap-2 wrap-anywhere"
          >
            {index > 0 && (
              <ChevronRight className="size-3.5 shrink-0" aria-hidden="true" />
            )}
            {to ? (
              <Link
                to={to}
                className="inline-flex min-h-9 items-center rounded-sm hover:text-primary hover:underline"
              >
                {label}
              </Link>
            ) : (
              <span aria-current="page" className="font-medium text-primary">
                {label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
