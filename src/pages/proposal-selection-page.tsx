import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { ProposalCard } from '@/components/proposal-card'
import { Button } from '@/components/ui/button'
import { roleArea } from '@/features/auth/account-routes'
import { FormMessage } from '@/features/auth/auth-input'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { useWorkflowAction } from '@/features/projects/use-workflow-action'
import { listWorkspace } from '@/features/projects/workspace'
import { Choice } from '@/features/projects/workflow-ui'
import { selectProposal } from '@/features/proposals/participation'
import { ProposalPagination } from '@/features/proposals/proposal-pagination'
import { listProposals } from '@/features/proposals/proposals'
import { useAuth } from '@/hooks/use-auth'
import { getSupabaseClient } from '@/services/supabase'

const loadSelectionProjects = (signal: AbortSignal) =>
  listWorkspace(signal, { professorNames: false })

function projectName(row: Awaited<ReturnType<typeof listWorkspace>>[number]) {
  return (
    row.published?.title?.trim() ||
    row.working?.title?.trim() ||
    `Rascunho · ${row.project.id.slice(0, 8)}`
  )
}

export function ProposalSelectionPage() {
  const { state } = useAuth()
  const [page, setPage] = useState(1)
  const [projectId, setProjectId] = useState('')
  const [selection, setSelection] = useState<{ id: string; title: string }>()
  const action = useWorkflowAction()
  const projects = useCatalogQuery(loadSelectionProjects)
  const load = useCallback(
    (signal: AbortSignal) =>
      listProposals(
        { page, search: '', stage: 'available', kind: '', oldest: false },
        signal,
        getSupabaseClient(),
      ),
    [page],
  )
  const { result, retry } = useCatalogQuery(load)
  if (state.status !== 'ready') return null
  const area = roleArea[state.profile.role]
  const availableProjects =
    projects.result.status === 'ready' ? projects.result.data : []
  const project = availableProjects.find((row) => row.project.id === projectId)

  function select(id: string, title: string) {
    if (
      !project ||
      action.busy ||
      !window.confirm(
        `Vincular “${title}” a “${projectName(project)}” e iniciar a avaliação?`,
      )
    )
      return
    setSelection(undefined)
    void action.run(async () => {
      await selectProposal(id, projectId)
      setSelection({ id: projectId, title })
      setPage(1)
      retry()
    })
  }

  return (
    <div className="grid gap-5">
      <Breadcrumbs
        items={[
          { label: 'Minha área', to: `/${area}` },
          { label: 'Seleção de propostas' },
        ]}
      />
      <PageHeader
        title="Seleção de propostas"
        description="Vincule uma proposta aprovada e disponível a um projeto para iniciar a avaliação."
      />
      {projects.result.status === 'loading' ? (
        <LoadingState label="Carregando projetos autorizados…" />
      ) : projects.result.status === 'error' ? (
        <ErrorState
          title="Projetos indisponíveis"
          description="Tente carregar os projetos novamente."
          onRetry={projects.retry}
        />
      ) : availableProjects.length ? (
        <div className="max-w-lg">
          <Choice
            label="Projeto para vínculo"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            disabled={action.busy}
          >
            <option value="">Escolha um projeto</option>
            {availableProjects.map((row) => (
              <option key={row.project.id} value={row.project.id}>
                {projectName(row)}
                {row.project.academic_terms?.code
                  ? ` · ${row.project.academic_terms.code}`
                  : ''}
              </option>
            ))}
          </Choice>
        </div>
      ) : (
        <EmptyState
          title="Nenhum projeto autorizado"
          description="É preciso ter um projeto autorizado para selecionar uma proposta."
        />
      )}
      {action.error && (
        <ErrorState
          title="Não foi possível selecionar a proposta"
          description="A proposta pode ter sido selecionada por outra pessoa ou o projeto pode estar indisponível para sua conta."
          onRetry={() => {
            retry()
            projects.retry()
          }}
        />
      )}
      {selection && (
        <div className="grid gap-2">
          <FormMessage
            notice={`“${selection.title}” vinculada ao projeto e em avaliação.`}
          />
          <Link
            to={`/${area}/projetos/${selection.id}`}
            className="w-fit font-semibold text-secondary underline"
          >
            Abrir projeto vinculado
          </Link>
        </div>
      )}
      {result.status === 'loading' ? (
        <LoadingState label="Carregando propostas disponíveis…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Propostas indisponíveis"
          description="Tente carregar a lista novamente."
          onRetry={retry}
        />
      ) : (
        <>
          {result.data.items.length ? (
            <ul
              aria-label="Propostas disponíveis"
              className="grid gap-4 md:grid-cols-2"
            >
              {result.data.items.map((proposal) => (
                <li key={proposal.id} className="grid min-w-0 gap-2">
                  <ProposalCard proposal={proposal} />
                  <Button
                    type="button"
                    className="w-fit"
                    variant="outline"
                    disabled={!project || action.busy}
                    onClick={() =>
                      proposal.id &&
                      select(proposal.id, proposal.title ?? 'Proposta')
                    }
                  >
                    Selecionar proposta
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="Nenhuma proposta disponível"
              description="Novas propostas podem ser selecionadas quando estiverem disponíveis no mural."
            />
          )}
          <ProposalPagination
            page={page}
            count={result.data.count}
            onChange={setPage}
          />
        </>
      )}
    </div>
  )
}
