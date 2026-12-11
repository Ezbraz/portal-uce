import { Link, Navigate, useLocation } from 'react-router'
import { ErrorState, LoadingState } from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { SignOutButton } from '@/features/auth/account-actions'
import {
  accountDestination,
  accountStatusLabels,
  roleArea,
  roleLabels,
} from '@/features/auth/account-routes'
import { AcademicProfile, DisplayNameForm } from '@/features/auth/profile-forms'
import { useAuth } from '@/hooks/use-auth'
import { privateAreas } from '@/lib/navigation'

export function AccountStatusPage() {
  const { state, refresh } = useAuth()
  const { pathname } = useLocation()
  if (state.status === 'initializing' || state.status === 'loading')
    return <LoadingState label="Consultando sua conta…" />
  if (state.status === 'anonymous') return <Navigate to="/entrar" replace />
  if (
    state.status === 'recovery' ||
    (state.status === 'ready' && state.profile.status === 'approved')
  ) {
    return <Navigate to={accountDestination(state) ?? '/entrar'} replace />
  }
  if (state.status === 'error')
    return (
      <div className="grid gap-4">
        <ErrorState
          title="Não foi possível consultar a conta"
          description={state.message}
          onRetry={refresh}
        />
        {state.session && <SignOutButton />}
      </div>
    )
  if (state.status === 'blocked') {
    if (pathname !== '/situacao-conta')
      return <Navigate to="/situacao-conta" replace />
    return (
      <div className="grid gap-5">
        <PageHeader
          title="Acesso indisponível"
          description="Seu perfil não está disponível para acesso às áreas privadas. Se precisar de ajuda, procure a administração do portal."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={refresh}
            className="h-11 px-3"
          >
            Consultar novamente
          </Button>
          <SignOutButton />
        </div>
      </div>
    )
  }
  if (pathname !== '/aguardando-aprovacao')
    return <Navigate to="/aguardando-aprovacao" replace />
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Aguardando aprovação"
        description="Seu perfil de estudante está em análise. Confira ou complete seus dados acadêmicos enquanto aguarda."
      />
      <AcademicProfile key={state.profile.id} userId={state.profile.id} />
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={refresh}
          className="h-11 px-3"
        >
          Atualizar situação
        </Button>
        <SignOutButton />
      </div>
    </div>
  )
}

export function AccountProfilePage() {
  const { state } = useAuth()
  if (state.status !== 'ready') return null
  const { profile } = state
  return (
    <div className="grid gap-7">
      <PageHeader
        title="Meu perfil"
        description={`${roleLabels[profile.role]} · Conta ${accountStatusLabels[profile.status].toLocaleLowerCase('pt-BR')}`}
      />
      <DisplayNameForm
        key={profile.id}
        userId={profile.id}
        name={profile.display_name}
      />
      {profile.role === 'student' && (
        <AcademicProfile key={profile.id} userId={profile.id} />
      )}
    </div>
  )
}

export function WorkspaceHomePage() {
  const { state } = useAuth()
  const { state: navigationState } = useLocation()
  if (state.status !== 'ready') return null
  const area = privateAreas[roleArea[state.profile.role]]
  return (
    <div className="grid gap-6">
      <PageHeader
        title={`Área de ${area.title.toLocaleLowerCase('pt-BR')}`}
        description={`Olá, ${state.profile.display_name}.`}
      />
      {navigationState?.restricted && (
        <p
          role="status"
          className="rounded-lg bg-blue-soft p-3 text-sm text-primary"
        >
          Essa área não está disponível para seu perfil.
        </p>
      )}
      {state.profile.role === 'admin' && (
        <Button asChild className="h-11 justify-self-start px-4">
          <Link to="/admin/usuarios">Gerenciar usuários</Link>
        </Button>
      )}
      <div className="flex flex-wrap gap-3">
        {area.links.map(({ to, label }) => (
          <Button key={to} asChild variant="outline" className="h-11 px-4">
            <Link to={to}>{label}</Link>
          </Button>
        ))}
      </div>
      {area.sections.length > 0 && (
        <section aria-label="Próximas etapas" className="grid gap-3">
          <h2 className="text-xl font-semibold text-primary">
            Seções previstas
          </h2>
          <ul className="list-inside list-disc space-y-2 text-muted-foreground">
            {area.sections.map((section) => (
              <li key={section}>{section}</li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
