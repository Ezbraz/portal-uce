import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation } from 'react-router'
import type { z } from 'zod'
import { PageHeader } from '@/components/page-header'
import { saveAcademicData } from '@/features/auth/account-service'
import {
  AuthInput,
  FormMessage,
  SubmitButton,
} from '@/features/auth/auth-input'
import {
  loginSchema,
  recoverySchema,
  signUpSchema,
} from '@/features/auth/auth-schemas'
import {
  authErrorCode,
  connectionMessage,
  isConnectionError,
} from '@/features/auth/auth-service'
import { useAuth } from '@/hooks/use-auth'
import { getSupabaseClient } from '@/services/supabase'

const authLink =
  'inline-flex min-h-11 items-center rounded-sm text-sm font-semibold text-secondary hover:underline'

export function LoginPage() {
  const { state } = useAuth()
  const { state: navigationState } = useLocation()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(loginSchema) })
  const [error, setError] = useState('')

  async function signIn(values: z.infer<typeof loginSchema>) {
    setError('')
    try {
      const { error } =
        await getSupabaseClient().auth.signInWithPassword(values)
      if (error) throw error
    } catch (error) {
      setError(
        isConnectionError(error)
          ? connectionMessage
          : authErrorCode(error) === 'email_not_confirmed'
            ? 'Confirme seu e-mail antes de entrar. Verifique também a pasta de spam.'
            : 'Não foi possível entrar. Confira o e-mail e a senha e tente novamente.',
      )
    }
  }

  const notice = navigationState?.passwordReset
    ? 'Senha atualizada. Entre com a nova senha.'
    : state.status === 'anonymous' && state.expired
      ? 'Sua sessão terminou. Entre novamente para continuar.'
      : undefined

  return (
    <>
      <PageHeader
        title="Entrar"
        description="Acesse sua conta no Portal UCE."
      />
      <form
        noValidate
        className="mt-6 grid gap-4"
        onSubmit={handleSubmit(signIn)}
      >
        <FormMessage error={error} notice={notice} />
        <AuthInput
          label="E-mail"
          type="email"
          autoComplete="username"
          error={errors.email?.message}
          {...register('email')}
        />
        <AuthInput
          label="Senha"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <SubmitButton busy={isSubmitting}>Entrar</SubmitButton>
      </form>
      <nav
        aria-label="Opções da conta"
        className="mt-4 flex flex-wrap gap-x-4 border-t pt-2"
      >
        <Link to="/cadastro" className={authLink}>
          Criar conta de estudante
        </Link>
        <Link to="/recuperar-senha" className={authLink}>
          Esqueci minha senha
        </Link>
      </nav>
    </>
  )
}

export function SignUpPage() {
  const { refresh } = useAuth()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(signUpSchema) })
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function signUp({
    displayName,
    email,
    enrollment,
    program,
    password,
  }: z.infer<typeof signUpSchema>) {
    setError('')
    try {
      const { data, error } = await getSupabaseClient().auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName },
          emailRedirectTo: new URL('/confirmar-email', location.origin).href,
        },
      })
      if (error) throw error
      // A confirmation-required signup has no session. Keep academic data out of Auth metadata.
      if (data.session?.user.email_confirmed_at) {
        try {
          await saveAcademicData(data.session.user.id, { enrollment, program })
        } finally {
          refresh()
        }
      } else {
        reset()
        setSent(true)
      }
    } catch (error) {
      setError(
        isConnectionError(error)
          ? connectionMessage
          : authErrorCode(error) === 'weak_password'
            ? 'A senha não atende aos critérios do serviço de autenticação.'
            : 'Não foi possível concluir o cadastro. Revise os dados e tente novamente.',
      )
    }
  }

  return (
    <>
      <PageHeader
        title="Criar conta de estudante"
        description="Confirme seu e-mail e aguarde a análise administrativa para acessar a área de estudante."
      />
      {sent ? (
        <div className="mt-5">
          <FormMessage notice="Se o cadastro puder ser concluído, você receberá um e-mail de confirmação. Depois de entrar, informe sua matrícula e seu curso na página de acompanhamento." />
          <Link to="/entrar" className={authLink}>
            Ir para Entrar
          </Link>
        </div>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit(signUp)}
          className="mt-6 grid gap-4"
        >
          <FormMessage error={error} />
          <AuthInput
            label="Nome completo"
            autoComplete="name"
            error={errors.displayName?.message}
            {...register('displayName')}
          />
          <AuthInput
            label="E-mail"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <AuthInput
            label="Matrícula"
            autoComplete="off"
            error={errors.enrollment?.message}
            {...register('enrollment')}
          />
          <AuthInput
            label="Curso"
            autoComplete="off"
            error={errors.program?.message}
            {...register('program')}
          />
          <AuthInput
            label="Senha"
            type="password"
            autoComplete="new-password"
            error={errors.password?.message}
            {...register('password')}
          />
          <AuthInput
            label="Confirme a senha"
            type="password"
            autoComplete="new-password"
            error={errors.confirmation?.message}
            {...register('confirmation')}
          />
          <p className="text-sm text-muted-foreground">
            Pode ser necessário informar matrícula e curso novamente após
            confirmar o e-mail.
          </p>
          <SubmitButton busy={isSubmitting}>Criar conta</SubmitButton>
        </form>
      )}
    </>
  )
}

export function RecoveryRequestPage() {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(recoverySchema) })
  const [sent, setSent] = useState(false)
  const [error, setError] = useState('')

  async function requestReset({ email }: z.infer<typeof recoverySchema>) {
    setError('')
    try {
      await getSupabaseClient().auth.resetPasswordForEmail(email, {
        redirectTo: new URL('/redefinir-senha', location.origin).href,
      })
      // Give the same response for registered, unknown, and ineligible addresses.
      reset()
      setSent(true)
    } catch {
      setError(connectionMessage)
    }
  }

  return (
    <>
      <PageHeader
        title="Recuperar senha"
        description="Informe o e-mail usado na sua conta."
      />
      {sent ? (
        <div className="mt-5">
          <FormMessage notice="Se houver uma conta elegível para esse e-mail, você receberá um link para redefinir a senha." />
        </div>
      ) : (
        <form
          noValidate
          onSubmit={handleSubmit(requestReset)}
          className="mt-6 grid gap-4"
        >
          <FormMessage error={error} />
          <AuthInput
            label="E-mail"
            type="email"
            autoComplete="email"
            error={errors.email?.message}
            {...register('email')}
          />
          <SubmitButton busy={isSubmitting}>Solicitar link</SubmitButton>
        </form>
      )}
      <Link className={`mt-4 ${authLink}`} to="/entrar">
        Voltar para Entrar
      </Link>
    </>
  )
}
