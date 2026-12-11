import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'

export function WorkflowError({ error }: { error: string }) {
  return error ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {error}
    </p>
  ) : null
}

export function WorkspaceSection({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="grid min-w-0 gap-4 rounded-xl border bg-card p-5 sm:p-6">
      <h2 className="text-xl font-semibold text-primary">{title}</h2>
      {children}
    </section>
  )
}

export function Choice({
  label,
  error,
  required,
  children,
  ...props
}: React.ComponentProps<'select'> & { label: string; error?: string }) {
  return (
    <FormField label={label} error={error} required={required}>
      {(field) => (
        <select
          {...props}
          {...field}
          required={required}
          className="h-11 w-full min-w-0 rounded-lg border border-input bg-card px-3 text-sm"
        >
          {children}
        </select>
      )}
    </FormField>
  )
}

export function BackToProjects({ area }: { area: string }) {
  return (
    <Button asChild variant="outline" className="h-11 w-fit px-4">
      <Link to={`/${area}/projetos`}>Voltar aos projetos</Link>
    </Button>
  )
}
