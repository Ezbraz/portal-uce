import { Button } from '@/components/ui/button'
import { commentDate, commentsPageSize } from './comments'

export function CommentText({
  name,
  text,
  date,
}: {
  name: string | null
  text: string | null
  date: string | null
}) {
  return (
    <div className="grid gap-2 wrap-anywhere">
      <h3 className="font-semibold text-primary">{name}</h3>
      {date && (
        <p className="text-sm text-muted-foreground">
          Enviado em <time dateTime={date}>{commentDate(date)}</time>
        </p>
      )}
      <p className="whitespace-pre-wrap text-foreground">{text}</p>
    </div>
  )
}

export function CommentPagination({
  page,
  total,
  onPage,
}: {
  page: number
  total: number
  onPage: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(total / commentsPageSize))
  if (pages === 1 && page === 1) return null
  return (
    <nav
      aria-label="Paginação de comentários"
      className="flex flex-wrap items-center gap-3"
    >
      <Button
        type="button"
        variant="outline"
        className="h-11"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
      >
        Anterior
      </Button>
      <span className="text-sm text-muted-foreground">
        Página {page}
        {page <= pages && ` de ${pages}`}
      </span>
      <Button
        type="button"
        variant="outline"
        className="h-11"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
      >
        Próxima
      </Button>
    </nav>
  )
}
