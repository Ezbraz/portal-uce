import { Plus } from 'lucide-react'
import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageContainer } from '@/components/page-container'
import { PageHeader } from '@/components/page-header'
import { ProposalCard } from '@/components/proposal-card'
import { SearchInput } from '@/components/search-input'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { Choice } from '@/features/projects/workflow-ui'
import { ProposalForm } from '@/features/proposals/proposal-form'
import { ProposalPagination } from '@/features/proposals/proposal-pagination'
import {
  listProposals,
  proposalDate,
  proposalFilters,
  proposalKinds,
  proposalStages,
  readProposal,
} from '@/features/proposals/proposals'

const crumbs = [
  { label: 'Início', to: '/' },
  { label: 'Propostas', to: '/propostas' },
]

function ProposalSearch({
  initial,
  onSearch,
}: {
  initial: string
  onSearch: (value: string) => void
}) {
  const [draft, setDraft] = useState(initial)
  return (
    <form
      className="flex max-w-2xl flex-wrap items-end gap-2"
      role="search"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(draft.trim())
      }}
    >
      <div className="min-w-0 flex-1">
        <SearchInput
          label="Buscar propostas"
          value={draft}
          placeholder="Título ou palavra-chave"
          onChange={(value) => setDraft(value.slice(0, 120))}
        />
      </div>
      <Button type="submit" variant="outline" className="h-11">
        Buscar
      </Button>
    </form>
  )
}

export function ProposalsPage() {
  const [params, setParams] = useSearchParams()
  const { search, kind, stage, oldest, page } = proposalFilters(params)
  const load = useCallback(
    (signal: AbortSignal) =>
      listProposals({ search, kind, stage, oldest, page }, signal),
    [search, kind, stage, oldest, page],
  )
  const { result, retry } = useCatalogQuery(load)

  function apply(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (key !== 'pagina') next.delete('pagina')
    if (value && !(key === 'pagina' && value === '1')) next.set(key, value)
    else next.delete(key)
    setParams(next, { preventScrollReset: true, flushSync: true })
  }

  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs items={[crumbs[0], { label: 'Propostas' }]} />
      <PageHeader
        title="Mural de propostas"
        description="Conheça sugestões de temas e solicitações de projetos ou serviços da comunidade."
        action={
          <Button asChild className="h-11 gap-2 px-4">
            <Link to="/propostas/nova">
              <Plus aria-hidden="true" /> Nova proposta
            </Link>
          </Button>
        }
      />
      <div className="my-6 grid gap-4">
        <ProposalSearch
          key={search}
          initial={search}
          onSearch={(value) => apply('q', value)}
        />
        <div className="grid gap-3 sm:grid-cols-3">
          <Choice
            label="Tipo"
            value={kind}
            onChange={(event) => apply('tipo', event.target.value)}
          >
            <option value="">Todos os tipos</option>
            {Object.entries(proposalKinds).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Choice>
          <Choice
            label="Situação"
            value={stage}
            onChange={(event) => apply('situacao', event.target.value)}
          >
            <option value="">Todas as situações</option>
            {Object.entries(proposalStages).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Choice>
          <Choice
            label="Ordenar por data"
            value={oldest ? 'antigas' : ''}
            onChange={(event) => apply('ordem', event.target.value)}
          >
            <option value="">Mais recentes primeiro</option>
            <option value="antigas">Mais antigas primeiro</option>
          </Choice>
        </div>
        {params.size > 0 && (
          <Button
            type="button"
            variant="outline"
            className="h-11 justify-self-start"
            onClick={() => setParams({})}
          >
            Limpar filtros
          </Button>
        )}
      </div>
      {result.status === 'loading' ? (
        <LoadingState label="Carregando propostas…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Mural indisponível"
          description="Verifique sua conexão e tente novamente."
          onRetry={retry}
        />
      ) : (
        <div className="grid gap-4">
          <p role="status" className="text-sm text-muted-foreground">
            {result.data.count}{' '}
            {result.data.count === 1
              ? 'proposta encontrada'
              : 'propostas encontradas'}
          </p>
          {result.data.items.length ? (
            <ul
              aria-label="Propostas publicadas"
              className="grid gap-4 md:grid-cols-2"
            >
              {result.data.items.map((proposal) => (
                <li className="min-w-0" key={proposal.id}>
                  <ProposalCard proposal={proposal} />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title={
                page === 1
                  ? 'Nenhuma proposta encontrada'
                  : 'Página indisponível'
              }
              description={
                page === 1
                  ? 'Experimente outros filtros ou envie uma proposta.'
                  : 'Volte à primeira página para consultar o mural.'
              }
            />
          )}
          <ProposalPagination
            page={page}
            count={result.data.count}
            onChange={(value) => apply('pagina', String(value))}
          />
        </div>
      )}
    </PageContainer>
  )
}

export function ProposalDetailsPage() {
  const { id = '' } = useParams()
  const load = useCallback(
    (signal: AbortSignal) => readProposal(id, signal),
    [id],
  )
  const { result, retry } = useCatalogQuery(load)
  const proposal = result.status === 'ready' ? result.data : null
  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs
        items={[...crumbs, { label: proposal?.title ?? 'Proposta' }]}
      />
      {result.status === 'loading' ? (
        <LoadingState label="Carregando proposta…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Não foi possível carregar a proposta"
          description="Verifique sua conexão e tente novamente."
          onRetry={retry}
        />
      ) : proposal ? (
        <article className="grid max-w-3xl gap-6 wrap-anywhere">
          <PageHeader
            title={proposal.title ?? 'Proposta'}
            action={
              proposal.development_stage ? (
                <StatusBadge status={proposal.development_stage} />
              ) : undefined
            }
          />
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
            {proposal.kind && <p>{proposalKinds[proposal.kind]}</p>}
            {proposal.created_at && (
              <p>
                Enviada em{' '}
                <time dateTime={proposal.created_at}>
                  {proposalDate(proposal.created_at)}
                </time>
              </p>
            )}
          </div>
          <section
            aria-labelledby="descricao-proposta"
            className="grid gap-3 rounded-xl border bg-card p-5 sm:p-6"
          >
            <h2
              id="descricao-proposta"
              className="text-xl font-semibold text-primary"
            >
              Descrição
            </h2>
            <p className="leading-relaxed whitespace-pre-wrap">
              {proposal.description}
            </p>
          </section>
          <section
            aria-labelledby="interesse-proposta"
            className="border-t pt-5"
          >
            <h2 id="interesse-proposta" className="font-semibold text-primary">
              Manifestação de interesse
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              O registro de interesse pelo portal será disponibilizado em uma
              próxima etapa.
            </p>
          </section>
        </article>
      ) : (
        <EmptyState
          title="Proposta indisponível"
          description="Esta proposta não está disponível no mural público."
          action={
            <Button asChild variant="outline">
              <Link to="/propostas">Voltar ao mural</Link>
            </Button>
          }
        />
      )}
    </PageContainer>
  )
}

export function NewProposalPage() {
  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs items={[...crumbs, { label: 'Nova proposta' }]} />
      <PageHeader
        title="Nova proposta"
        description="Sugira um tema ou solicite um projeto ou serviço de extensão."
      />
      <ProposalForm />
    </PageContainer>
  )
}
