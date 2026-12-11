import { ArrowUpRight } from 'lucide-react'
import { Link } from 'react-router'
import { StatusBadge } from '@/components/status-badge'
import { Card } from '@/components/ui/card'
import {
  proposalKinds,
  type PublicProposal,
} from '@/features/proposals/proposals'

export function ProposalCard({ proposal }: { proposal: PublicProposal }) {
  return (
    <Card asChild>
      <article className="h-full gap-0 bg-card p-5 shadow-surface sm:p-6">
        <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-medium text-muted-foreground">
          {proposal.development_stage && (
            <StatusBadge status={proposal.development_stage} />
          )}
          {proposal.kind && <span>{proposalKinds[proposal.kind]}</span>}
        </div>
        <h2 className="text-xl leading-snug font-semibold tracking-tight wrap-anywhere text-primary">
          <Link
            to={`/propostas/${proposal.id}`}
            className="inline-flex items-start gap-1.5 rounded-sm hover:text-secondary hover:underline"
          >
            {proposal.title}{' '}
            <ArrowUpRight className="mt-1 size-4 shrink-0" aria-hidden="true" />
          </Link>
        </h2>
        <p className="mt-3 line-clamp-4 text-sm leading-relaxed wrap-anywhere text-muted-foreground">
          {proposal.description}
        </p>
      </article>
    </Card>
  )
}
