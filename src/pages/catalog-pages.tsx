import { Plus } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { DemoNotice } from '@/components/demo-notice'
import { EmptyState } from '@/components/content-states'
import { PageContainer } from '@/components/page-container'
import { PageHeader } from '@/components/page-header'

import { ProposalCard } from '@/components/proposal-card'
import { SearchInput } from '@/components/search-input'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { demoProposals } from '@/fixtures/public-content'
import { NotFoundPage } from '@/pages/not-found-page'

const home = { label: 'Início', to: '/' }

function normalizeSearch(value: string) {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLocaleLowerCase('pt-BR')
}

function useCatalogSearch() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  return {
    params,
    query,
    search: normalizeSearch(query),
    update(key: 'q', value: string) {
      const next = new URLSearchParams(params)
      if (value) next.set(key, value)
      else next.delete(key)
      // The URL controls the search input, so commit each keystroke before the next one.
      setParams(next, {
        replace: key === 'q',
        flushSync: key === 'q',
        preventScrollReset: true,
      })
    },
  }
}

export function ProposalsPage() {
  const { query, search, update } = useCatalogSearch()
  const proposals = demoProposals.filter((proposal) =>
    normalizeSearch(`${proposal.title} ${proposal.description}`).includes(
      search,
    ),
  )
  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs items={[home, { label: 'Propostas' }]} />
      <PageHeader
        title="Mural de propostas"
        description="Explore exemplos de sugestões de temas e solicitações de projetos ou serviços."
        action={
          <Button asChild className="h-11 gap-2 px-4">
            <Link to="/propostas/nova">
              <Plus aria-hidden="true" /> Nova proposta
            </Link>
          </Button>
        }
      />
      <div className="mt-6">
        <DemoNotice>
          Mural demonstrativo. As propostas abaixo são fictícias.
        </DemoNotice>
      </div>
      <div className="my-6 max-w-md">
        <SearchInput
          label="Buscar propostas"
          value={query}
          placeholder="Título ou palavra-chave"
          onChange={(value) => update('q', value)}
        />
      </div>
      {proposals.length > 0 ? (
        <ul
          aria-label="Propostas demonstrativas"
          className="grid gap-4 md:grid-cols-2"
        >
          {proposals.map((proposal) => (
            <li key={proposal.id}>
              <ProposalCard proposal={proposal} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Nenhuma proposta encontrada"
          description="Experimente outro termo de busca."
        />
      )}
      <p role="status" className="sr-only">
        {proposals.length}{' '}
        {proposals.length === 1
          ? 'proposta encontrada'
          : 'propostas encontradas'}
      </p>
    </PageContainer>
  )
}

export function ProposalDetailsPage() {
  const { id } = useParams()
  const proposal = demoProposals.find((item) => item.id === id)
  if (!proposal) return <NotFoundPage />

  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs
        items={[
          home,
          { label: 'Propostas', to: '/propostas' },
          { label: proposal.title },
        ]}
      />
      <PageHeader
        title={proposal.title}
        description={proposal.description}
        action={<StatusBadge status={proposal.status} />}
      />
      <div className="mt-6">
        <DemoNotice>
          Proposta demonstrativa. Esta página descreve uma solicitação fictícia.
        </DemoNotice>
      </div>
    </PageContainer>
  )
}

export function NewProposalPage() {
  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs
        items={[
          home,
          { label: 'Propostas', to: '/propostas' },
          { label: 'Nova proposta' },
        ]}
      />
      <PageHeader
        title="Nova proposta"
        description="O formulário de envio será disponibilizado quando o mural estiver integrado à moderação."
      />
      <Button asChild variant="outline" className="mt-6 h-11 bg-card px-4">
        <Link to="/propostas">Voltar ao mural</Link>
      </Button>
    </PageContainer>
  )
}
