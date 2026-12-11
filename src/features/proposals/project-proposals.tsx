import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, LoadingState } from '@/components/content-states'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { FormMessage } from '@/features/auth/auth-input'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { useWorkflowAction } from '@/features/projects/use-workflow-action'
import { WorkspaceSection } from '@/features/projects/workflow-ui'
import { advanceProposal, listLinkedProposals } from './participation'
import { ProposalPagination } from './proposal-pagination'
import { proposalKinds, proposalStages } from './proposals'

export function ProjectProposals({
  project,
  canAdvance,
}: {
  project: string
  canAdvance: boolean
}) {
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState('')
  const action = useWorkflowAction()
  const load = useCallback(
    (signal: AbortSignal) => listLinkedProposals(project, page, signal),
    [project, page],
  )
  const { result, retry } = useCatalogQuery(load)

  function advance(id: string, stage: 'in_development' | 'completed') {
    const label = proposalStages[stage]
    if (
      !canAdvance ||
      action.busy ||
      !window.confirm(`Atualizar a situação da proposta para “${label}”?`)
    )
      return
    setNotice('')
    void action.run(async () => {
      await advanceProposal(id, stage)
      setNotice(`Situação atualizada para “${label}”.`)
      retry()
    })
  }

  return (
    <WorkspaceSection title="Propostas vinculadas">
      <FormMessage notice={notice} />
      {action.error && (
        <ErrorState
          title="Não foi possível atualizar a situação"
          description="Consulte novamente o estado da proposta e as permissões do projeto."
          onRetry={retry}
        />
      )}
      {result.status === 'loading' ? (
        <LoadingState label="Carregando propostas vinculadas…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Vínculos indisponíveis"
          description="Tente carregar a lista novamente."
          onRetry={retry}
        />
      ) : (
        <>
          {result.data.items.length ? (
            <ul className="grid gap-3">
              {result.data.items.map((item) => {
                const next =
                  item.development_stage === 'under_evaluation'
                    ? 'in_development'
                    : item.development_stage === 'in_development'
                      ? 'completed'
                      : null
                return (
                  <li
                    key={item.proposal_id}
                    className="grid gap-2 rounded-lg border p-3 wrap-anywhere"
                  >
                    <Link
                      className="w-fit font-semibold text-secondary underline"
                      to={`/propostas/${item.proposal_id}`}
                    >
                      {item.title}
                    </Link>
                    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      {item.development_stage && (
                        <StatusBadge status={item.development_stage} />
                      )}
                      {item.kind && <span>{proposalKinds[item.kind]}</span>}
                    </div>
                    {canAdvance && next && item.proposal_id && (
                      <Button
                        type="button"
                        variant="outline"
                        className="w-fit"
                        disabled={action.busy}
                        onClick={() =>
                          item.proposal_id && advance(item.proposal_id, next)
                        }
                      >
                        {next === 'in_development'
                          ? 'Iniciar desenvolvimento'
                          : 'Concluir proposta'}
                      </Button>
                    )}
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-sm text-muted-foreground">
              Ainda não há propostas vinculadas a este projeto.
            </p>
          )}
          <ProposalPagination
            page={page}
            count={result.data.count}
            onChange={setPage}
          />
        </>
      )}
    </WorkspaceSection>
  )
}
