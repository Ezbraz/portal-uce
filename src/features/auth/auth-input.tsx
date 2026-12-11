import type { ComponentProps } from 'react'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'

export function AuthInput({
  label,
  description,
  error,
  required = true,
  ...props
}: ComponentProps<typeof Input> & {
  label: string
  description?: string
  error?: string
}) {
  return (
    <FormField
      label={label}
      description={description}
      error={error}
      required={required}
    >
      {(fieldProps) => (
        <Input
          {...props}
          {...fieldProps}
          required={required}
          className="h-11 min-w-0 bg-card focus-visible:ring-ring"
        />
      )}
    </FormField>
  )
}

export function FormMessage({
  error,
  notice,
}: {
  error?: string
  notice?: string
}) {
  return error ? (
    <p role="alert" className="text-sm font-medium text-destructive">
      {error}
    </p>
  ) : notice ? (
    <p
      role="status"
      className="rounded-lg bg-blue-soft p-3 text-sm text-primary"
    >
      {notice}
    </p>
  ) : null
}

export function SubmitButton({
  busy,
  children,
}: {
  busy: boolean
  children: string
}) {
  return (
    <Button type="submit" disabled={busy} className="h-11 self-start px-4">
      {busy ? 'Aguarde…' : children}
    </Button>
  )
}
