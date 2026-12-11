import { GraduationCap } from 'lucide-react'
import { Link } from 'react-router'

export function PortalBrand() {
  return (
    <Link to="/" className="inline-flex w-fit items-center gap-3 rounded-lg">
      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <GraduationCap className="size-5" aria-hidden="true" />
      </span>
      <span className="grid leading-tight">
        <span className="text-[1.0625rem] font-semibold tracking-tight text-primary">
          Portal UCE
        </span>
        <span className="text-xs font-medium text-muted-foreground">
          CI / UFPB
        </span>
      </span>
      <span className="sr-only">Página inicial</span>
    </Link>
  )
}
