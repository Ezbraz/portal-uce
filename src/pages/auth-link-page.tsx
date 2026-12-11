import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, Navigate, useNavigate } from 'react-router'
import type { z } from 'zod'
import { ErrorState, LoadingState } from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { accountDestination } from '@/features/auth/account-routes'
import {
  AuthInput,
  FormMessage,
  SubmitButton,
} from '@/features/auth/auth-input'
import { resetSchema } from '@/features/auth/auth-schemas'
import {
  authErrorCode,
  connectionMessage,
  isConnectionError,
  verifyEmailLink,
} from '@/features/auth/auth-service'
import { useAuth } from '@/hooks/use-auth'
import { getSupabaseClient } from '@/services/supabase'

function useEmailLink(flow: 'confirmation' | 'recovery') {
  const [link] = useState(() => {
    const params = new URLSearchParams(location.search)
    const rawType = params.get('type')
    const token = params.get('token_hash')
    const type =
      flow === 'recovery'
        ? 'recovery'
        : rawType === 'invite'
          ? 'invite'
          : 'email'
    const valid = rawType === type
    return {
      token: valid ? token : null,
      type,
      failed:
        Boolean(token && !valid) ||
        params.has('error') ||
        params.has('error_code'),
    } as const
  })
  const [result, setResult] = useState<
    'idle' | 'checking' | 'verified' | 'invalid' | 'connection'
  >(link.token ? 'checking' : link.failed ? 'invalid' : 'idle')
  const [attempt, retry] = useState(0)

  useEffect(() => {
    if (location.search || location.hash)
      window.history.replaceState(window.history.state, '', location.pathname)
    if (!link.token) return
    let active = true
    void verifyEmailLink(link.token, link.type).then(
      () => {
        if (active) setResult('verified')
      },
      (error: unknown) => {
        if (active)
          setResult(isConnectionError(error) ? 'connection' : 'invalid')
      },
    )
    return () => {
      active = false
    }
  }, [link, attempt])
  return {
    result,
    retry: () => {
      setResult('checking')
      retry((value) => value + 1)
    },
  }
}

export function ConfirmEmailPage() {
  const { state, refresh } = useAuth()
  const { result, retry } = useEmailLink('confirmation')
  if (
    result === 'checking' ||
    (result === 'verified' &&
      (state.status === 'initializing' || state.status === 'loading'))
  ) {
    return <LoadingState label="Confirmando seu e-mail…" />
  }
  if (result === 'verified') {
    if (state.status === 'error')
      return (
        <ErrorState
          title="E-mail confirmado"
          description={state.message}
          onRetry={refresh}
        />
      )
    const destination = accountDestination(state)
    return <Navigate to={destination ?? '/entrar'} replace />
  }
  return (
    <div className="grid gap-5">
      <PageHeader title="Confirmar e-mail" />
      {result === 'connection' ? (
        <ErrorState
          title="Não foi possível confirmar o e-mail"
          description={connectionMessage}
          onRetry={retry}
        />
      ) : (
        <p className="text-sm text-muted-foreground">
          O link está incompleto, expirou ou já foi usado. Se seu e-mail já foi
          confirmado, entre com sua conta.
        </p>
      )}
      <Button
        asChild
        variant="outline"
        className="h-11 justify-self-start px-4"
      >
        <Link to="/entrar">Ir para Entrar</Link>
      </Button>
    </div>
  )
}

export function ResetPasswordPage() {
  const { state, signOut } = useAuth()
  const { result, retry } = useEmailLink('recovery')
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(resetSchema) })
  const [error, setError] = useState('')
  const [updated, setUpdated] = useState(false)
  const [closing, setClosing] = useState(false)

  async function finishRecovery() {
    setClosing(true)
    setError('')
    try {
      await signOut()
      navigate('/entrar', { replace: true, state: { passwordReset: true } })
    } catch {
      setError(
        'A senha foi atualizada. Tente encerrar a sessão de recuperação para entrar com a nova senha.',
      )
    } finally {
      setClosing(false)
    }
  }

  async function resetPassword({ password }: z.infer<typeof resetSchema>) {
    if (state.status !== 'recovery') return
    setError('')
    try {
      const { error } = await getSupabaseClient().auth.updateUser({ password })
      if (error) throw error
      setUpdated(true)
      await finishRecovery()
    } catch (error) {
      setError(
        isConnectionError(error)
          ? connectionMessage
          : authErrorCode(error) === 'same_password'
            ? 'Escolha uma senha diferente da atual.'
            : 'A senha não pôde ser redefinida. Revise os dados ou solicite um novo link.',
      )
    }
  }

  if (result === 'checking' || state.status === 'initializing')
    return <LoadingState label="Verificando o link de recuperação…" />
  if (result === 'connection')
    return (
      <ErrorState
        title="Não foi possível verificar o link"
        description={connectionMessage}
        onRetry={retry}
      />
    )
  return (
    <div className="grid gap-5">
      <PageHeader title="Redefinir senha" />
      {updated ? (
        <>
          <FormMessage
            error={error}
            notice="Senha atualizada. Encerre a sessão de recuperação para continuar."
          />
          <Button
            type="button"
            disabled={closing}
            onClick={() => void finishRecovery()}
            className="h-11 justify-self-start px-4"
          >
            Encerrar sessão de recuperação
          </Button>
        </>
      ) : state.status === 'recovery' && result !== 'invalid' ? (
        <form
          noValidate
          className="grid gap-4"
          onSubmit={handleSubmit(resetPassword)}
        >
          <FormMessage error={error} />
          <AuthInput
            label="Nova senha"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <AuthInput
            label="Confirme a nova senha"
            type="password"
            autoComplete="new-password"
            error={errors.confirmation?.message}
            {...register('confirmation')}
          />
          <SubmitButton busy={isSubmitting}>Atualizar senha</SubmitButton>
        </form>
      ) : (
        <>
          <p className="text-sm text-muted-foreground">
            Abra um link válido de recuperação enviado por e-mail. Links
            expirados ou já usados precisam ser substituídos.
          </p>
          <Button
            asChild
            variant="outline"
            className="h-11 justify-self-start px-4"
          >
            <Link to="/recuperar-senha">Solicitar novo link</Link>
          </Button>
        </>
      )}
    </div>
  )
}
