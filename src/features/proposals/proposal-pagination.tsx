import { Button } from '@/components/ui/button'
import { proposalPageSize } from './proposals'

export function ProposalPagination({
  page,
  count,
  onChange,
  label = 'Paginação de propostas',
}: {
  page: number
  count: number
  onChange: (page: number) => void
  label?: string
}) {
  const pages = Math.max(1, Math.ceil(count / proposalPageSize))
  if (page > pages)
    return (
      <Button type="button" variant="outline" onClick={() => onChange(1)}>
        Primeira página
      </Button>
    )
  if (pages === 1) return null
  return (
    <nav aria-label={label} className="flex flex-wrap items-center gap-3">
      <Button
        type="button"
        variant="outline"
        className="h-11"
        disabled={page === 1}
        onClick={() => onChange(page - 1)}
      >
        Anterior
      </Button>
      <span className="text-sm text-muted-foreground">
        Página {page} de {pages}
      </span>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        disabled={page >= pages || page >= 10000}
        onClick={() => onChange(page + 1)}
      >
        Próxima
      </Button>
    </nav>
  )
}
