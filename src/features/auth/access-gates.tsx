import { Navigate, Outlet } from 'react-router'
import { ErrorState, LoadingState } from '@/components/content-states'
import { PageContainer } from '@/components/page-container'
import { accountDestination, roleArea } from '@/features/auth/account-routes'
import type { AccountRole } from '@/features/auth/auth-context'
import { useAuth } from '@/hooks/use-auth'
import { DashboardLayout } from '@/layouts/dashboard-layout'

export function GuestGate() {
  const { state, refresh } = useAuth()
  const destination = accountDestination(state)
  if (destination) return <Navigate to={destination} replace />
  if (state.status === 'initializing' || state.status === 'loading')
    return <LoadingState label="Verificando sessão…" />
  if (state.status === 'error')
    return (
      <ErrorState
        title="Acesso indisponível"
        description={state.message}
        onRetry={refresh}
      />
    )
  return <Outlet />
}

export function ProtectedArea({ role }: { role?: AccountRole }) {
  const { state, refresh } = useAuth()
  if (state.status === 'initializing' || state.status === 'loading') {
    return (
      <main id="conteudo" tabIndex={-1}>
        <LoadingState label="Verificando permissões…" />
      </main>
    )
  }
  if (state.status === 'error' && !state.session) {
    return (
      <main id="conteudo" tabIndex={-1}>
        <PageContainer className="py-10">
          <ErrorState
            title="Acesso indisponível"
            description={state.message}
            onRetry={refresh}
          />
        </PageContainer>
      </main>
    )
  }
  if (state.status === 'anonymous') return <Navigate to="/entrar" replace />
  if (state.status !== 'ready' || state.profile.status !== 'approved') {
    return (
      <Navigate to={accountDestination(state) ?? '/situacao-conta'} replace />
    )
  }
  if (role && state.profile.role !== role) {
    return (
      <Navigate
        to={`/${roleArea[state.profile.role]}`}
        state={{ restricted: true }}
        replace
      />
    )
  }
  return (
    <DashboardLayout role={roleArea[state.profile.role]}>
      <Outlet />
    </DashboardLayout>
  )
}
