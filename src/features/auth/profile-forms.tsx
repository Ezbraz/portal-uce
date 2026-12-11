import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { ErrorState, LoadingState } from '@/components/content-states'
import {
  readAcademicData,
  saveAcademicData,
  saveDisplayName,
} from '@/features/auth/account-service'
import {
  AuthInput,
  FormMessage,
  SubmitButton,
} from '@/features/auth/auth-input'
import { academicSchema, displayName } from '@/features/auth/auth-schemas'
import { useAuth } from '@/hooks/use-auth'

type AcademicData = z.infer<typeof academicSchema>

function AcademicForm({
  userId,
  initial,
}: {
  userId: string
  initial: AcademicData
}) {
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(academicSchema),
    defaultValues: initial,
  })
  const [feedback, setFeedback] = useState<{ error?: string; notice?: string }>(
    {},
  )

  async function save(values: AcademicData) {
    setFeedback({})
    try {
      await saveAcademicData(userId, values)
      setFeedback({ notice: 'Dados acadêmicos salvos.' })
    } catch {
      setFeedback({
        error:
          'Não foi possível salvar os dados acadêmicos. Verifique sua sessão e tente novamente.',
      })
    }
  }
  return (
    <form className="grid gap-4" noValidate onSubmit={handleSubmit(save)}>
      <AuthInput
        label="Matrícula"
        error={errors.enrollment?.message}
        {...register('enrollment')}
      />
      <AuthInput
        label="Curso"
        error={errors.program?.message}
        {...register('program')}
      />
      <FormMessage {...feedback} />
      <SubmitButton busy={isSubmitting}>Salvar dados acadêmicos</SubmitButton>
    </form>
  )
}

export function AcademicProfile({ userId }: { userId: string }) {
  const [attempt, retry] = useState(0)
  const [result, setResult] = useState<AcademicData | 'error'>()
  useEffect(() => {
    const abort = new AbortController()
    void readAcademicData(userId, abort.signal).then(
      (values) => {
        if (!abort.signal.aborted) setResult(values)
      },
      () => {
        if (!abort.signal.aborted) setResult('error')
      },
    )
    return () => abort.abort()
  }, [userId, attempt])

  return (
    <section aria-label="Dados acadêmicos" className="grid max-w-lg gap-4">
      <h2 className="text-xl font-semibold text-primary">Dados acadêmicos</h2>
      <p className="text-sm text-muted-foreground">
        Sua matrícula e seu curso ficam restritos à sua conta e à administração.
      </p>
      {result === 'error' ? (
        <ErrorState
          title="Dados acadêmicos indisponíveis"
          description="Tente carregar os dados novamente."
          onRetry={() => {
            setResult(undefined)
            retry((value) => value + 1)
          }}
        />
      ) : result ? (
        <AcademicForm userId={userId} initial={result} />
      ) : (
        <LoadingState label="Carregando dados acadêmicos…" />
      )}
    </section>
  )
}

const nameSchema = z.object({ displayName })

export function DisplayNameForm({
  userId,
  name,
}: {
  userId: string
  name: string
}) {
  const { refresh } = useAuth()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(nameSchema),
    defaultValues: { displayName: name },
  })
  const [error, setError] = useState('')
  async function save(values: z.infer<typeof nameSchema>) {
    setError('')
    try {
      await saveDisplayName(userId, values.displayName)
      refresh()
    } catch {
      setError('Não foi possível atualizar o nome. Tente novamente.')
    }
  }
  return (
    <form
      className="grid max-w-lg gap-4"
      noValidate
      onSubmit={handleSubmit(save)}
    >
      <AuthInput
        label="Nome completo"
        autoComplete="name"
        error={errors.displayName?.message}
        {...register('displayName')}
      />
      <FormMessage error={error} />
      <SubmitButton busy={isSubmitting}>Atualizar nome</SubmitButton>
    </form>
  )
}
