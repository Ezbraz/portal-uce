import { Search } from 'lucide-react'
import { FormField } from '@/components/form-field'
import { Input } from '@/components/ui/input'

type SearchInputProps = {
  label: string
  value: string
  placeholder?: string
  onChange: (value: string) => void
}

export function SearchInput({
  label,
  value,
  placeholder,
  onChange,
}: SearchInputProps) {
  return (
    <FormField label={label}>
      {(fieldProps) => (
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            {...fieldProps}
            type="search"
            value={value}
            placeholder={placeholder}
            onChange={(event) => onChange(event.currentTarget.value)}
            className="h-12 bg-card pl-10 text-base placeholder:text-muted-foreground focus-visible:ring-ring"
          />
        </div>
      )}
    </FormField>
  )
}
