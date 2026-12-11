import { Plus } from 'lucide-react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { DemoNotice } from '@/components/demo-notice'
import { EmptyState } from '@/components/content-states'
import { PageContainer } from '@/components/page-container'
import { PageHeader } from '@/components/page-header'
import { ProjectCard } from '@/components/project-card'
import { ProposalCard } from '@/components/proposal-card'
import { SearchInput } from '@/components/search-input'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import {
  disciplines,
  isDiscipline,
} from '@/features/public-content/disciplines'
import { demoProjects, demoProposals } from '@/fixtures/public-content'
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
    update(key: 'q' | 'disciplina', value: string) {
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

export function ProjectsPage() {
  const { params, query, search, update } = useCatalogSearch()
  const discipline = params.get('disciplina')
  const activeDiscipline = isDiscipline(discipline) ? discipline : ''
  const projects = demoProjects.filter(
    (project) =>
      (!activeDiscipline || project.discipline === activeDiscipline) &&
      normalizeSearch(
        `${project.title} ${project.description} ${project.topic}`,
      ).includes(search),
  )
  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs items={[home, { label: 'Projetos' }]} />
      <PageHeader
        title="Catálogo de projetos"
        description="Explore exemplos de iniciativas das disciplinas UCE I, UCE II e UCE III."
      />
      <div className="mt-6">
        <DemoNotice>
          Catálogo demonstrativo. A consulta aos projetos reais será integrada
          em uma próxima etapa.
        </DemoNotice>
      </div>
      <div className="my-6 grid gap-4 sm:max-w-2xl sm:grid-cols-[minmax(0,1fr)_13rem]">
        <SearchInput
          label="Buscar projetos"
          value={query}
          placeholder="Título ou palavra-chave"
          onChange={(value) => update('q', value)}
        />
        <label className="grid gap-2 text-sm font-semibold text-primary">
          Disciplina
          <select
            value={activeDiscipline}
            onChange={(event) =>
              update('disciplina', event.currentTarget.value)
            }
            className="h-12 min-w-0 rounded-lg border border-input bg-card px-3 text-base font-normal text-foreground"
          >
            <option value="">Todas as disciplinas</option>
            {Object.entries(disciplines).map(([id, { name }]) => (
              <option key={id} value={id}>
                {name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {projects.length > 0 ? (
        <ul
          aria-label="Projetos demonstrativos"
          className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
        >
          {projects.map((project) => (
            <li key={project.id}>
              <ProjectCard project={project} />
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="Nenhum projeto encontrado"
          description="Experimente outro termo ou escolha uma disciplina diferente."
        />
      )}
      <p role="status" className="sr-only">
        {projects.length}{' '}
        {projects.length === 1 ? 'projeto encontrado' : 'projetos encontrados'}
      </p>
    </PageContainer>
  )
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

export function ProjectDetailsPage() {
  const { id } = useParams()
  const project = demoProjects.find((item) => item.id === id)
  if (!project) return <NotFoundPage />

  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs
        items={[
          home,
          { label: 'Projetos', to: '/projetos' },
          { label: project.title },
        ]}
      />
      <PageHeader
        title={project.title}
        description={project.description}
        eyebrow={disciplines[project.discipline].name}
      />
      <div className="mt-6">
        <DemoNotice>
          Projeto demonstrativo. Esta página descreve uma iniciativa fictícia.
        </DemoNotice>
      </div>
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
