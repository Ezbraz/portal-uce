import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { Card } from '@/components/ui/card'
import { disciplines } from '@/features/public-content/disciplines'
import type { PublicProject } from '@/types/public-content'

export function ProjectCard({
  project,
  headingLevel = 2,
}: {
  project: PublicProject
  headingLevel?: 2 | 3
}) {
  const { name, icon: Icon } = disciplines[project.discipline]
  const Heading = headingLevel === 3 ? 'h3' : 'h2'
  return (
    <Card asChild>
      <article className="h-full gap-0 bg-card p-5 shadow-surface sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-muted-foreground">
          <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-soft px-2 py-1 text-primary">
            <Icon className="size-3.5" aria-hidden="true" /> {name}
          </span>
          <span>{project.topic}</span>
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
