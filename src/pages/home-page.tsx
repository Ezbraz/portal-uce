import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FolderOpen,
  Lightbulb,
  MessageSquare,
} from 'lucide-react'
import { Link } from 'react-router'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageContainer } from '@/components/page-container'
import { ProjectCard } from '@/components/project-card'
import { SectionHeading } from '@/components/section-heading'
import { Button } from '@/components/ui/button'
import {
  disciplines,
  isDiscipline,
} from '@/features/public-content/disciplines'
import {
  listDisciplines,
  listRecentProjects,
} from '@/features/projects/catalog'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'

const participation = [
  {
    title: 'Conheça os projetos',
    description:
      'Explore as iniciativas das disciplinas de extensão e descubra o que estudantes e professores estão construindo.',
    icon: FolderOpen,
  },
  {
    title: 'Compartilhe uma ideia',
    description:
      'Use o mural para conhecer propostas e descobrir como uma necessidade da comunidade pode se tornar um projeto.',
    icon: Lightbulb,
  },
  {
    title: 'Acompanhe as iniciativas',
    description:
      'Volte ao catálogo para acompanhar novos projetos, resultados e materiais compartilhados.',
    icon: MessageSquare,
  },
]

export function HomePage() {
  const disciplineQuery = useCatalogQuery(listDisciplines)
  const recent = useCatalogQuery(listRecentProjects)
  return (
    <>
      <section aria-labelledby="hero-title" className="border-b">
        <PageContainer className="grid items-center gap-8 py-10 sm:gap-10 sm:py-14 lg:grid-cols-[.95fr_1.05fr] lg:gap-12 lg:py-16 xl:gap-16 xl:py-18">
          <div>
            <p className="mb-5 flex items-center gap-2 text-[.6875rem] font-semibold tracking-[.14em] text-accent uppercase sm:text-xs">
              <span
                className="size-2 shrink-0 rounded-full bg-accent"
                aria-hidden="true"
              />
              Extensão universitária · CI/UFPB
            </p>
            <h1
              id="hero-title"
              className="max-w-[12ch] text-[clamp(2.75rem,7.1vw,4.5rem)] leading-[1.02] font-semibold tracking-[-.063em] text-primary"
            >
              A universidade mais perto da{' '}
              <span className="text-accent">comunidade.</span>
            </h1>
            <p className="mt-5 max-w-[31rem] text-base leading-relaxed text-muted-foreground sm:text-lg">
              Conheça os projetos de extensão do Centro de Informática da UFPB e
              encontre formas de participar das iniciativas que conectam
              tecnologia e comunidade.
            </p>
            <div className="mt-7 flex flex-wrap gap-2 sm:gap-3">
              <Button
                asChild
                className="h-12 gap-2 rounded-lg px-4 font-semibold sm:px-5"
              >
                <Link to="/projetos">
                  Explorar projetos <ArrowRight aria-hidden="true" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="h-12 gap-2 rounded-lg bg-card px-4 font-semibold text-primary sm:px-5"
              >
                <Link to="/propostas">
                  Ver propostas <ArrowUpRight aria-hidden="true" />
                </Link>
              </Button>
            </div>
          </div>
          <figure className="relative aspect-[4/3] min-w-0 overflow-hidden rounded-2xl bg-blue-soft shadow-surface sm:aspect-[3/2] lg:aspect-[5/4]">
            <img
              src="/images/extensao-colaborativa.webp"
              width="1440"
              height="960"
              fetchPriority="high"
              alt="Estudantes colaboram em uma oficina de tecnologia."
              className="h-full w-full object-cover"
            />
            <figcaption className="absolute right-3 bottom-3 rounded-md bg-primary px-2.5 py-1.5 text-xs text-primary-foreground">
              Imagem ilustrativa
            </figcaption>
          </figure>
        </PageContainer>
      </section>

      <section aria-labelledby="disciplinas" className="bg-card">
        <PageContainer className="py-12 sm:py-16">
          <SectionHeading
            id="disciplinas"
            eyebrow="Percurso acadêmico"
            title="Disciplinas de extensão"
            description="Conheça as três disciplinas e explore os projetos de cada uma."
          />
          {disciplineQuery.result.status === 'loading' ? (
            <LoadingState label="Carregando disciplinas…" />
          ) : disciplineQuery.result.status === 'error' ? (
            <ErrorState
              title="Disciplinas indisponíveis"
              description="Tente carregar as disciplinas novamente."
              onRetry={disciplineQuery.retry}
            />
          ) : disciplineQuery.result.data.length === 0 ? (
            <EmptyState
              title="Nenhuma disciplina disponível"
              description="As disciplinas serão exibidas quando estiverem cadastradas."
            />
          ) : (
            <ul className="grid gap-3 md:grid-cols-3 md:gap-4">
              {disciplineQuery.result.data.map(({ id, name, code }) => {
                const key = code.toLowerCase()
                const Icon = isDiscipline(key)
                  ? disciplines[key].icon
                  : BookOpen
                return (
                  <li key={id}>
                    <Link
                      to={`/projetos?disciplina=${id}`}
                      className="group flex h-full gap-3 rounded-xl border bg-background p-4 hover:border-secondary hover:bg-blue-soft sm:p-5"
                    >
                      <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-highlight-soft text-accent">
                        <Icon className="size-5" aria-hidden="true" />
                      </span>
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 font-semibold text-primary">
                          {name}{' '}
                          <ArrowUpRight className="size-4" aria-hidden="true" />
                        </span>
                        <span className="mt-1 block text-sm text-muted-foreground">
                          Ver projetos
                        </span>
                      </span>
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </PageContainer>
      </section>

      <section aria-labelledby="projetos-recentes" className="border-y">
        <PageContainer className="py-12 sm:py-16">
          <SectionHeading
            id="projetos-recentes"
            title="Projetos recentes"
            action={
              <Link
                to="/projetos"
                className="inline-flex min-h-11 items-center gap-2 rounded text-sm font-semibold text-secondary hover:underline"
              >
                Ver todo o catálogo{' '}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
            }
          />
          {recent.result.status === 'loading' ? (
            <LoadingState label="Carregando projetos recentes…" />
          ) : recent.result.status === 'error' ? (
            <ErrorState
              title="Projetos recentes indisponíveis"
              description="Tente carregar os projetos novamente."
              onRetry={recent.retry}
            />
          ) : recent.result.data.length === 0 ? (
            <EmptyState
              title="Ainda não há projetos publicados"
              description="Os projetos de extensão aparecerão aqui após a publicação."
            />
          ) : (
            <ul className="grid gap-4 md:grid-cols-3">
              {recent.result.data.map((project) => (
                <li key={project.id}>
                  <ProjectCard project={project} headingLevel={3} />
                </li>
              ))}
            </ul>
          )}
        </PageContainer>
      </section>

      <section aria-labelledby="mural" className="bg-card">
        <PageContainer className="pt-12 sm:pt-16">
          <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl bg-primary px-6 py-8 text-primary-foreground sm:px-9 sm:py-10">
            <div className="max-w-2xl">
              <Lightbulb className="mb-4 size-6" aria-hidden="true" />
              <h2
                id="mural"
                className="text-3xl font-semibold tracking-[-.04em] sm:text-4xl"
              >
                Mural de propostas
              </h2>
              <p className="mt-3 max-w-xl leading-relaxed text-primary-foreground/90">
                Conheça sugestões de temas e solicitações de projetos que podem
                aproximar estudantes, professores e comunidade.
              </p>
            </div>
            <Button
              asChild
              variant="outline"
              className="h-12 gap-2 bg-card px-4 font-semibold text-primary focus-visible:ring-white"
            >
              <Link to="/propostas">
                Acessar o mural <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </PageContainer>
      </section>

      <section aria-labelledby="participacao" className="bg-card">
        <PageContainer className="py-12 sm:py-16">
          <SectionHeading id="participacao" title="Como participar" />
          <ul className="grid gap-6 md:grid-cols-3 md:gap-8">
            {participation.map(({ title, description, icon: Icon }) => (
              <li key={title} className="border-t pt-4">
                <Icon className="mb-3 size-5 text-accent" aria-hidden="true" />
                <h3 className="font-semibold text-primary">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </li>
            ))}
          </ul>
        </PageContainer>
      </section>
    </>
  )
}
