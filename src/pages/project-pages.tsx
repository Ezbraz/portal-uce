import { useCallback, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { FormField } from '@/components/form-field'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageContainer } from '@/components/page-container'
import { PageHeader } from '@/components/page-header'
import { ProjectCard } from '@/components/project-card'
import { SearchInput } from '@/components/search-input'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import {
  catalogFilters,
  catalogId,
  listCatalogOptions,
  listProjects,
  pageSize,
  readProject,
} from '@/features/projects/catalog'
import { ProjectMaterials } from '@/features/projects/project-materials'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'

const home = { label: 'Início', to: '/' }
const projectsLink = { label: 'Projetos', to: '/projetos' }

function ProjectSearch({
  initial,
  onSearch,
}: {
  initial: string
  onSearch: (value: string) => void
}) {
  const [value, setValue] = useState(initial)
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onSearch(value.trim())
      }}
    >
      <div className="min-w-0 flex-1 basis-48">
        <SearchInput
          label="Buscar projetos"
          value={value}
          placeholder="Título ou palavra-chave"
          onChange={(text) => setValue(text.slice(0, 120))}
        />
      </div>
      <Button type="submit" className="h-12 px-4">
        Buscar
      </Button>
    </form>
  )
}

function Filter({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: { id: string; label: string }[]
  onChange: (value: string) => void
}) {
  return (
    <FormField label={label}>
      {(field) => (
        <select
          {...field}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="h-12 min-w-0 rounded-lg border border-input bg-card px-3 text-base font-normal text-foreground"
        >
          <option value="">Todos</option>
          {value && !options.some((option) => option.id === value) && (
            <option value={value}>Seleção indisponível</option>
          )}
          {options.map((option) => (
            <option key={option.id} value={option.id}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FormField>
  )
}

export function ProjectsPage() {
  const [params, setParams] = useSearchParams()
  const { search, discipline, professor, term, page } = catalogFilters(params)
  const load = useCallback(
    (signal: AbortSignal) =>
      listProjects({ search, discipline, professor, term, page }, signal),
    [search, discipline, professor, term, page],
  )
  const { result, retry } = useCatalogQuery(load)
  const options = useCatalogQuery(listCatalogOptions)
  const filters = options.result.status === 'ready' ? options.result.data : null
  const pages =
    result.status === 'ready'
      ? Math.max(1, Math.ceil(result.data.count / pageSize))
      : 1

  function apply(
    key: 'q' | 'disciplina' | 'professor' | 'periodo' | 'pagina',
    value: string,
  ) {
    const next = new URLSearchParams(params)
    if (key !== 'pagina') next.delete('pagina')
    if (value && !(key === 'pagina' && value === '1')) next.set(key, value)
    else next.delete(key)
    setParams(next, { preventScrollReset: true, flushSync: true })
  }

  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs items={[home, { label: 'Projetos' }]} />
      <PageHeader
        title="Catálogo de projetos"
        description="Explore as iniciativas das disciplinas UCE I, UCE II e UCE III."
      />
      <div className="my-6 grid gap-4">
        <div className="max-w-2xl">
          <ProjectSearch
            key={search}
            initial={search}
            onSearch={(value) => apply('q', value)}
          />
        </div>
        {filters && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Filter
              label="Disciplina"
              value={discipline}
              options={filters.disciplines.map(({ id, name }) => ({
                id,
                label: name,
              }))}
              onChange={(value) => apply('disciplina', value)}
            />
            <Filter
              label="Professor responsável"
              value={professor}
              options={filters.professors.flatMap(
                ({ professor_catalog_id, professor_name }) =>
                  professor_catalog_id && professor_name
                    ? [{ id: professor_catalog_id, label: professor_name }]
                    : [],
              )}
              onChange={(value) => apply('professor', value)}
            />
            <Filter
              label="Período letivo"
              value={term}
              options={filters.terms.map(({ id, code }) => ({
                id,
                label: code,
              }))}
              onChange={(value) => apply('periodo', value)}
            />
          </div>
        )}
        {options.result.status === 'loading' && (
          <LoadingState label="Carregando filtros…" />
        )}
        {options.result.status === 'error' && (
          <ErrorState
            title="Filtros indisponíveis"
            description="Não foi possível carregar as opções de filtro."
            onRetry={options.retry}
          />
        )}
        {params.size > 0 && (
          <Button
            type="button"
            variant="outline"
            className="h-11 justify-self-start px-4"
            onClick={() => setParams(new URLSearchParams())}
          >
            Limpar filtros
          </Button>
        )}
      </div>
      {result.status === 'loading' ? (
        <LoadingState label="Carregando projetos…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Catálogo indisponível"
          description="Verifique sua conexão e tente novamente."
          onRetry={retry}
        />
      ) : (
        <>
          <p role="status" className="mb-4 text-sm text-muted-foreground">
            {result.data.count}{' '}
            {result.data.count === 1
              ? 'projeto encontrado'
              : 'projetos encontrados'}
          </p>
          {result.data.projects.length ? (
            <ul
              aria-label="Projetos publicados"
              className="grid gap-4 md:grid-cols-2 lg:grid-cols-3"
            >
              {result.data.projects.map((project) => (
                <li key={project.id}>
                  <ProjectCard project={project} />
                </li>
              ))}
            </ul>
          ) : result.data.outOfRange || page > pages ? (
            <EmptyState
              title="Página indisponível"
              description="Volte à primeira página para consultar os resultados."
              action={
                <Button type="button" onClick={() => apply('pagina', '1')}>
                  Primeira página
                </Button>
              }
            />
          ) : (
            <EmptyState
              title="Nenhum projeto encontrado"
              description="O catálogo ainda não tem projetos que correspondam à consulta."
            />
          )}
          {pages > 1 && page <= pages && (
            <nav
              aria-label="Paginação de projetos"
              className="mt-6 flex flex-wrap items-center gap-3"
            >
              <Button
                type="button"
                variant="outline"
                disabled={page === 1}
                className="h-11"
                onClick={() => apply('pagina', String(page - 1))}
              >
                Anterior
              </Button>
              <span className="text-sm text-muted-foreground">
                Página {page} de {pages}
              </span>
              <Button
                type="button"
                variant="outline"
                disabled={page === pages}
                className="h-11"
                onClick={() => apply('pagina', String(page + 1))}
              >
                Próxima
              </Button>
            </nav>
          )}
        </>
      )}
    </PageContainer>
  )
}

const dateFormat = new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' })
function formatDate(value: string | null) {
  const date = value ? new Date(value) : null
  return date && Number.isFinite(date.getTime())
    ? dateFormat.format(date)
    : null
}

export function ProjectDetailsPage() {
  const id = catalogId(useParams().id)
  const load = useCallback(
    (signal: AbortSignal) => readProject(id, signal),
    [id],
  )
  const { result, retry } = useCatalogQuery(load)
  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs
        items={[
          home,
          projectsLink,
          {
            label:
              result.status === 'ready'
                ? (result.data?.project.title ?? 'Projeto')
                : 'Projeto',
          },
        ]}
      />
      {result.status === 'loading' ? (
        <LoadingState label="Carregando projeto…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Não foi possível carregar o projeto"
          description="Verifique sua conexão e tente novamente."
          onRetry={retry}
        />
      ) : !result.data ? (
        <>
          <PageHeader
            title="Projeto indisponível"
            description="Este projeto não está disponível para consulta pública."
          />
          <Button asChild className="mt-6 h-11">
            <Link to="/projetos">Voltar ao catálogo</Link>
          </Button>
        </>
      ) : (
        <ProjectContent data={result.data} />
      )}
    </PageContainer>
  )
}

function ProjectContent({
  data: { project, assets },
}: {
  data: NonNullable<Awaited<ReturnType<typeof readProject>>>
}) {
  const metadata = [
    ['Disciplina', project.disciplines?.name],
    ['Período letivo', project.academic_terms?.code],
    ['Professor responsável', project.professor_name],
    ['Início', formatDate(project.starts_on)],
    ['Conclusão', formatDate(project.ends_on)],
  ].filter(([, value]) => value?.trim())
  const sections = [
    ['Objetivos', project.objectives],
    ['Público-alvo', project.target_audience],
    ['Atividades', project.activities],
    ['Metodologia', project.methodology],
    ['Resultados e impactos', project.results],
    ['Parceiros', project.partners],
  ].filter(([, value]) => value?.trim())
  const students = project.student_names?.filter((value) => value.trim()) ?? []
  return (
    <article className="grid max-w-4xl gap-7 wrap-anywhere">
      <PageHeader
        title={project.title ?? 'Projeto'}
        action={
          project.project_stage?.trim() ? (
            <StatusBadge label={project.project_stage} />
          ) : undefined
        }
      />
      {project.description?.trim() && (
        <p className="leading-relaxed whitespace-pre-line text-muted-foreground">
          {project.description}
        </p>
      )}
      {(metadata.length > 0 || students.length > 0) && (
        <dl className="grid gap-4 rounded-xl border bg-card p-5 text-sm sm:grid-cols-2">
          {metadata.map(([label, value]) => (
            <div key={label}>
              <dt className="font-semibold text-primary">{label}</dt>
              <dd className="mt-1 text-muted-foreground">{value}</dd>
            </div>
          ))}
          {students.length > 0 && (
            <div>
              <dt className="font-semibold text-primary">
                Estudantes participantes
              </dt>
              <dd className="mt-1 text-muted-foreground">
                <ul className="list-inside list-disc">
                  {students.map((name, index) => (
                    <li key={`${index}-${name}`}>{name}</li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>
      )}
      {sections.map(([heading, text]) => (
        <section key={heading} className="grid gap-2">
          <h2 className="text-xl font-semibold text-primary">{heading}</h2>
          <p className="leading-relaxed whitespace-pre-line text-muted-foreground">
            {text}
          </p>
        </section>
      ))}
      <ProjectMaterials assets={assets} />
      <section
        aria-labelledby="comentarios"
        className="grid gap-2 border-t pt-5"
      >
        <h2 id="comentarios" className="text-xl font-semibold text-primary">
          Comentários
        </h2>
        <p className="text-sm text-muted-foreground">
          A participação por comentários será disponibilizada em uma próxima
          etapa.
        </p>
      </section>
    </article>
  )
}
