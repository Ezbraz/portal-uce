import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { FormField } from '@/components/form-field'
import {
  AuthInput,
  FormMessage,
  SubmitButton,
} from '@/features/auth/auth-input'
import { proposalKinds, sendProposal } from './proposals'

const bounded = (limit: number) =>
  z
    .string()
    .trim()
    .refine(
      (value) => [...value].length <= limit,
      `Use até ${limit} caracteres.`,
    )
const required = (label: string, limit: number) =>
  bounded(limit).refine((value) => value.length > 0, label)
const schema = z.object({
  kind: z.enum(['topic_suggestion', 'project_service_request']),
  title: required('Informe o título.', 200),
  description: required('Informe a descrição.', 12000),
  contactName: bounded(120),
  contactEmail: bounded(254).refine(
    (value) => !value || /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value),
    'Informe um e-mail válido.',
  ),
  website: z.literal(''),
})

const defaults = {
  kind: 'topic_suggestion',
  title: '',
  description: '',
  contactName: '',
  contactEmail: '',
  website: '',
} as const
const connectionError =
  'Não foi possível confirmar o envio. Verifique sua conexão antes de tentar novamente.'

export function ProposalForm() {
  const [feedback, setFeedback] = useState<{ notice?: string; error?: string }>(
    {},
  )
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: defaults,
  })
  return (
    <form
      noValidate
      aria-describedby="aviso-proposta"
      className="mt-6 grid max-w-2xl gap-5 rounded-xl border bg-card p-5 sm:p-6"
      onSubmit={handleSubmit(
        async (fields) => {
          setFeedback({})
          try {
            const error = await sendProposal(fields)
            if (error) setFeedback({ error })
            else {
              reset()
              setFeedback({
                notice:
                  'Proposta recebida. Ela será analisada antes da publicação.',
              })
            }
          } catch {
            setFeedback({ error: connectionError })
          }
        },
        () => setFeedback({}),
      )}
    >
      <p id="aviso-proposta" className="text-sm text-muted-foreground">
        A proposta será moderada antes da publicação. Os dados de contato são
        privados. O envio não garante a execução do projeto ou serviço.
      </p>
      <fieldset className="grid gap-2">
        <legend className="mb-2 text-sm font-semibold">Tipo de proposta</legend>
        {Object.entries(proposalKinds).map(([value, label]) => (
          <label
            key={value}
            className="flex min-h-11 items-center gap-3 rounded-lg border px-3 text-sm"
          >
            <input type="radio" value={value} {...register('kind')} />
            {label}
          </label>
        ))}
      </fieldset>
      <AuthInput
        label="Título"
        required
        maxLength={400}
        error={errors.title?.message}
        {...register('title')}
      />
      <FormField
        label="Descrição"
        required
        description="Use até 12.000 caracteres. Evite colocar dados de contato neste campo."
        error={errors.description?.message}
      >
        {(props) => (
          <textarea
            {...props}
            {...register('description')}
            required
            maxLength={24000}
            rows={7}
            className="rounded-lg border border-input bg-card p-3 text-sm"
          />
        )}
      </FormField>
      <fieldset className="grid gap-4 border-t pt-4">
        <legend className="pr-2 text-sm font-semibold">
          Contato privado (opcional)
        </legend>
        <AuthInput
          label="Nome de contato"
          required={false}
          autoComplete="name"
          maxLength={240}
          error={errors.contactName?.message}
          {...register('contactName')}
        />
        <AuthInput
          label="E-mail de contato"
          required={false}
          type="email"
          autoComplete="email"
          maxLength={508}
          error={errors.contactEmail?.message}
          {...register('contactEmail')}
        />
      </fieldset>
      <input type="hidden" {...register('website')} />
      <FormMessage {...feedback} />
      <SubmitButton busy={isSubmitting}>Enviar proposta</SubmitButton>
    </form>
  )
}
