import { Badge } from '@/components/ui/badge'

const statuses = {
  available: { label: 'Disponível', style: 'bg-highlight-soft text-accent' },
  under_evaluation: {
    label: 'Em avaliação',
    style: 'bg-warm-soft text-warm-foreground',
  },
  in_development: {
    label: 'Em desenvolvimento',
    style: 'bg-blue-soft text-primary',
  },
  completed: { label: 'Concluída', style: 'bg-muted text-muted-foreground' },
}

export type ProposalStatus = keyof typeof statuses

export function StatusBadge({ status }: { status: ProposalStatus }) {
  const { label, style } = statuses[status]
  return (
    <Badge variant="outline" className={`border-transparent ${style}`}>
      {label}
    </Badge>
  )
}
