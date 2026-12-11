import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'

export type NavigationItem = { label: string; to: string; end?: boolean }

type NavigationProps = {
  items: readonly NavigationItem[]
  label: string
  vertical?: boolean
  onNavigate?: () => void
}

export function Navigation({
  items,
  label,
  vertical = false,
  onNavigate,
}: NavigationProps) {
  return (
    <nav aria-label={label}>
      <ul className={cn('flex gap-1', vertical && 'flex-col')}>
        {items.map(({ label, to, end }) => (
          <li key={to}>
            <NavLink
              end={end ?? to === '/'}
              to={to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex min-h-11 items-center rounded-lg px-3 text-sm font-medium text-muted-foreground hover:bg-muted hover:text-primary',
                  isActive && 'bg-blue-soft text-primary',
                )
              }
            >
              {label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
