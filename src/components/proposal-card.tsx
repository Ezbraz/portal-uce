import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/status-badge'
import { Card } from '@/components/ui/card'
import type { PublicProposal } from '@/types/public-content'

export function ProposalCard({ proposal }: { proposal: PublicProposal }) {
  return (
    <Card asChild>
      <article className="h-full gap-0 bg-card p-5 shadow-surface sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
          <StatusBadge status={proposal.status} />
          <span>
            {proposal.kind === 'topic_suggestion'
              ? 'Sugestão de tema'
              : 'Solicitação de projeto ou serviço'}
          </span>
        </div>
        <h2 className="text-xl leading-snug font-semibold tracking-tight text-primary">
          <Link
            to={`/propostas/${proposal.id}`}
            className="inline-flex items-start gap-1.5 rounded-sm hover:text-secondary hover:underline"
          >
            {proposal.title}{' '}
            <ArrowUpRight className="mt-1 size-4 shrink-0" aria-hidden="true" />
          </Link>
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          {proposal.description}
        </p>
      </article>
    </Card>
  )
}
