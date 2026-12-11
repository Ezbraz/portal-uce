import { Info } from 'lucide-react'

export function DemoNotice({
  children = 'Dados demonstrativos. Este conteúdo apresenta exemplos fictícios.',
}: {
  children?: string
}) {
  return (
    <p className="flex items-start gap-2 rounded-lg bg-blue-soft px-3.5 py-3 text-sm leading-relaxed text-primary">
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" /> {children}
    </p>
  )
}
