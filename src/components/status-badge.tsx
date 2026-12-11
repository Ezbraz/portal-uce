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

export function StatusBadge(
  props: { status: ProposalStatus } | { label: string },
) {
  const { label, style } =
    'status' in props
      ? statuses[props.status]
      : { label: props.label, style: 'bg-blue-soft text-primary' }
  return (
    <Badge
      variant="outline"
      className={`border-transparent ${'label' in props ? 'h-auto max-w-full whitespace-normal' : ''} ${style}`}
    >
      {label}
    </Badge>
  )
}
