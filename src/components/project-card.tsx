import { ArrowUpRight, BookOpen } from 'lucide-react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/card'
import type { CatalogCard } from '@/features/projects/catalog'
import {
  disciplines,
  isDiscipline,
} from '@/features/public-content/disciplines'

export function ProjectCard({
  project,
  headingLevel = 2,
}: {
  project: CatalogCard
  headingLevel?: 2 | 3
}) {
  const code = project.disciplines?.code.toLowerCase() ?? null
  const Icon = isDiscipline(code) ? disciplines[code].icon : BookOpen
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  return (
    <Card asChild>
      <article className="h-full gap-0 bg-card p-5 wrap-anywhere shadow-surface sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-soft px-2 py-1 text-primary">
            <Icon className="size-3.5" aria-hidden="true" />{' '}
            {project.disciplines?.name ?? 'Extensão'}
          </span>
          {project.professor_name && <span>{project.professor_name}</span>}
        </div>
        <Heading className="text-xl leading-snug font-semibold tracking-tight text-primary">
          <Link
            to={`/projetos/${project.id}`}
            className="inline-flex items-start gap-1.5 rounded-sm hover:text-secondary hover:underline"
          >
            {project.title}{' '}
            <ArrowUpRight className="mt-1 size-4 shrink-0" aria-hidden="true" />
          </Link>
        </Heading>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {project.description}
        </p>
      </article>
    </Card>
  )
}
