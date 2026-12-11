import { useId, type ReactNode } from 'react'
import { Label } from '@/components/ui/label'

type FieldControlProps = {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: true
}

type FormFieldProps = {
  label: string
  description?: string
  error?: string
  required?: boolean
  children: (props: FieldControlProps) => ReactNode
}

export function FormField({
  label,
  description,
  error,
  required,
  children,
}: FormFieldProps) {
  const id = useId()
  const descriptionId = description ? `${id}-description` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy =
    [descriptionId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-baseline gap-x-2">
        <Label htmlFor={id} className="font-semibold text-primary">
          {label}
        </Label>
        {required && (
          <span aria-hidden="true" className="text-xs text-muted-foreground">
            Obrigatório
          </span>
        )}
      </div>
      {children({
        id,
        'aria-describedby': describedBy,
        'aria-invalid': error ? true : undefined,
      })}
      {description && (
        <p id={descriptionId} className="text-sm text-muted-foreground">
          {description}
        </p>
      )}
      {error && (
        <p id={errorId} role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  )
}
