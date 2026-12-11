import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { roleArea } from '@/features/auth/account-routes'
import { CommentPagination, CommentText } from '@/features/comments/comment-ui'
import {
  commentStatuses,
  listModeration,
  listModerationProjects,
  moderateComment,
  type CommentStatus,
} from '@/features/comments/comments'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { useWorkflowAction } from '@/features/projects/use-workflow-action'
import { Choice, WorkflowError } from '@/features/projects/workflow-ui'
import { useAuth } from '@/hooks/use-auth'

export function CommentsModerationPage() {
  const { state } = useAuth()
  const [project, setProject] = useState('')
  const [status, setStatus] = useState<CommentStatus | ''>('pending')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState('')
  const action = useWorkflowAction()
  const projects = useCatalogQuery(listModerationProjects)
  const load = useCallback(
    (signal: AbortSignal) => listModeration(project, status, page, signal),
    [project, status, page],
  )
  const { result, retry } = useCatalogQuery(load)
  if (state.status !== 'ready') return null
  const area = roleArea[state.profile.role]
  const names = new Map(
    projects.result.status === 'ready'
      ? projects.result.data.map(({ id, title }) => [id, title])
      : [],
  )

  function decide(id: string, approve: boolean) {
    if (
      !window.confirm(
        approve
          ? 'Aprovar e exibir este comentário no catálogo?'
          : 'Rejeitar este comentário?',
      )
    )
      return
    setNotice('')
    void action.run(async () => {
      await moderateComment(id, approve)
      setNotice(approve ? 'Comentário aprovado.' : 'Comentário rejeitado.')
      setPage(1)
      retry()
    })
  }

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Minha área', to: `/${area}` },
          { label: 'Comentários' },
        ]}
      />
      <div className="grid gap-5">
        <PageHeader
          title="Comentários"
          description="Analise os comentários enviados aos projetos."
        />
        <div className="grid max-w-2xl gap-3 sm:grid-cols-2">
          <Choice
            label="Projeto"
            value={project}
            disabled={projects.result.status !== 'ready'}
            onChange={(event) => {
              setProject(event.target.value)
              setPage(1)
            }}
          >
            <option value="">Todos os projetos disponíveis</option>
            {[...names].map(([id, title]) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </Choice>
          <Choice
            label="Situação"
            value={status}
            onChange={(event) => {
              const value = event.target.value
              setStatus(
                value === 'pending' ||
                  value === 'approved' ||
                  value === 'rejected'
                  ? value
                  : '',
              )
              setPage(1)
            }}
          >
            <option value="">Todas</option>
            {Object.entries(commentStatuses).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Choice>
        </div>
        {projects.result.status === 'error' && (
          <ErrorState
            title="Filtro de projetos indisponível"
            description="Você pode consultar comentários ou tentar carregar os projetos novamente."
            onRetry={projects.retry}
          />
        )}
        <WorkflowError error={action.error} />
        {notice && (
          <p role="status" className="rounded-lg bg-blue-soft p-3 text-primary">
            {notice}
          </p>
        )}
        {result.status === 'loading' ? (
          <LoadingState label="Carregando comentários…" />
        ) : result.status === 'error' ? (
          <ErrorState
            title="Comentários indisponíveis"
            description="Tente carregar a lista novamente."
            onRetry={retry}
          />
        ) : (
          <>
            {result.data.items.length ? (
              <ul className="grid gap-4">
                {result.data.items.map((item) => (
                  <li
                    key={item.id}
                    className="grid gap-3 rounded-xl border bg-card p-5"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <Link
                        className="font-semibold wrap-anywhere text-secondary underline"
                        to={`/${area}/projetos/${item.project_id}`}
                      >
                        {names.get(item.project_id) ??
                          'Ver projeto relacionado'}
                      </Link>
                      <StatusBadge
                        label={commentStatuses[item.moderation_status]}
                      />
                    </div>
                    <CommentText
                      name={item.author_name}
                      text={item.body}
                      date={item.created_at}
                    />
                    {item.moderation_status === 'pending' && (
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          disabled={action.busy}
                          className="h-11"
                          onClick={() => decide(item.id, true)}
                        >
                          Aprovar
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          disabled={action.busy}
                          className="h-11"
                          onClick={() => decide(item.id, false)}
                        >
                          Rejeitar
                        </Button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="Nenhum comentário encontrado"
                description="Altere os filtros para consultar outros comentários."
              />
            )}
            <CommentPagination
              page={page}
              total={result.data.total}
              onPage={setPage}
            />
          </>
        )}
      </div>
    </>
  )
}
