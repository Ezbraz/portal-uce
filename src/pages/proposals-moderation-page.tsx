import { useCallback, useState } from 'react'
import { Breadcrumbs } from '@/components/breadcrumbs'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { AuthInput, FormMessage } from '@/features/auth/auth-input'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { useWorkflowAction } from '@/features/projects/use-workflow-action'
import { Choice, WorkflowError } from '@/features/projects/workflow-ui'
import { ProposalPagination } from '@/features/proposals/proposal-pagination'
import {
  filterValue,
  listProposalModeration,
  moderateProposal,
  moderationStatuses,
  proposalDate,
  proposalKinds,
  type ProposalKind,
  type ProposalModeration,
} from '@/features/proposals/proposals'

export function ProposalsModerationPage() {
  const [kind, setKind] = useState<ProposalKind | ''>('')
  const [moderation, setModeration] = useState<ProposalModeration | ''>(
    'pending',
  )
  const [date, setDate] = useState('')
  const [page, setPage] = useState(1)
  const [notice, setNotice] = useState('')
  const action = useWorkflowAction()
  const load = useCallback(
    (signal: AbortSignal) =>
      listProposalModeration({ kind, moderation, date, page }, signal),
    [kind, moderation, date, page],
  )
  const { result, retry } = useCatalogQuery(load)

  function decide(id: string, approve: boolean) {
    if (
      action.busy ||
      !window.confirm(
        approve
          ? 'Aprovar e publicar esta proposta no mural?'
          : 'Rejeitar esta proposta?',
      )
    )
      return
    setNotice('')
    void action.run(async () => {
      await moderateProposal(id, approve)
      setNotice(
        approve ? 'Proposta aprovada e publicada.' : 'Proposta rejeitada.',
      )
      setPage(1)
      retry()
    })
  }

  return (
    <div className="grid gap-5">
      <Breadcrumbs
        items={[{ label: 'Minha área', to: '/admin' }, { label: 'Propostas' }]}
      />
      <PageHeader
        title="Moderação de propostas"
        description="Analise os envios da comunidade antes de publicar no mural."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Choice
          label="Tipo"
          value={kind}
          onChange={(event) => {
            setKind(filterValue(event.target.value, proposalKinds))
            setPage(1)
          }}
        >
          <option value="">Todos os tipos</option>
          {Object.entries(proposalKinds).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Choice>
        <Choice
          label="Situação de moderação"
          value={moderation}
          onChange={(event) => {
            setModeration(filterValue(event.target.value, moderationStatuses))
            setPage(1)
          }}
        >
          <option value="">Todas as situações</option>
          {Object.entries(moderationStatuses).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </Choice>
        <AuthInput
          label="Data de envio (UTC)"
          required={false}
          type="date"
          value={date}
          min="0001-01-01"
          max="9999-12-31"
          onChange={(event) => {
            const { value, validity } = event.target
            setDate(validity.valid ? value : '')
            setPage(1)
          }}
        />
      </div>
      <WorkflowError error={action.error} />
      <FormMessage notice={notice} />
      {result.status === 'loading' ? (
        <LoadingState label="Carregando propostas…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Propostas indisponíveis"
          description="Tente carregar a lista novamente."
          onRetry={retry}
        />
      ) : (
        <>
          {result.data.items.length ? (
            <ul aria-label="Propostas recebidas" className="grid gap-4">
              {result.data.items.map((item) => (
                <li
                  key={item.id}
                  className="grid min-w-0 gap-4 rounded-xl border bg-card p-5 wrap-anywhere"
                >
                  <div>
                    <h2 className="text-lg font-semibold text-primary">
                      {item.title}
                    </h2>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                      <StatusBadge
                        label={moderationStatuses[item.moderation_status]}
                      />
                      <span>{proposalKinds[item.kind]}</span>
                      <span>
                        Enviada em{' '}
                        <time dateTime={item.created_at}>
                          {proposalDate(item.created_at)}
                        </time>
                      </span>
                    </div>
                  </div>
                  <p className="text-sm whitespace-pre-wrap">
                    {item.description}
                  </p>
                  {item.proposal_contacts && (
                    <div className="grid gap-1 rounded-lg bg-muted p-3 text-sm">
                      <h3 className="font-semibold">Contato privado</h3>
                      {item.proposal_contacts.contact_name && (
                        <p>{item.proposal_contacts.contact_name}</p>
                      )}
                      {item.proposal_contacts.contact_email && (
                        <p>{item.proposal_contacts.contact_email}</p>
                      )}
                    </div>
                  )}
                  {item.moderation_status === 'pending' && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        className="h-11"
                        disabled={action.busy}
                        onClick={() => decide(item.id, true)}
                      >
                        Aprovar
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="h-11"
                        disabled={action.busy}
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
              title="Nenhuma proposta encontrada"
              description="Altere os filtros para consultar outras propostas."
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
