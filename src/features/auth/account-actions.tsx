import { LogIn, LogOut, UserRound } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { accountDestination } from '@/features/auth/account-routes'
import { useAuth } from '@/hooks/use-auth'

export function SignOutButton({ onSuccess }: { onSuccess?: () => void }) {
  const { signOut } = useAuth()
  const navigate = useNavigate()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(false)

  async function leave() {
    setBusy(true)
    setError(false)
    try {
      await signOut()
      onSuccess?.()
      navigate('/entrar', { replace: true })
    } catch {
      setError(true)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div>
      <Button
        type="button"
        variant="outline"
        disabled={busy}
        onClick={() => void leave()}
        className="h-11 gap-2 bg-card px-3"
      >
        <LogOut aria-hidden="true" /> {busy ? 'Saindo…' : 'Sair'}
      </Button>
      {error && (
        <p role="alert" className="mt-1 max-w-48 text-xs text-destructive">
          Não foi possível sair. Tente novamente.
        </p>
      )}
    </div>
  )
}

export function AccountActions({ onNavigate }: { onNavigate?: () => void }) {
  const { state } = useAuth()
  if (state.status === 'initializing') return null
  if (!state.session)
    return (
      <Button
        asChild
        variant="outline"
        className="h-11 gap-2 bg-card px-4 font-semibold"
      >
        <Link to="/entrar" onClick={onNavigate}>
          <LogIn aria-hidden="true" /> Entrar
        </Link>
      </Button>
    )

  const destination = accountDestination(state)
  const label =
    state.status === 'blocked'
      ? 'Conta indisponível'
      : state.status === 'recovery'
        ? 'Redefinir senha'
        : destination === '/aguardando-aprovacao'
          ? 'Aguardando aprovação'
          : state.status === 'error'
            ? 'Situação da conta'
            : 'Minha área'

  return (
    <div className="flex flex-wrap items-start gap-2">
      {destination && (
        <Button
          asChild
          variant="outline"
          className="h-11 gap-2 bg-card px-3 font-semibold"
        >
          <Link to={destination} onClick={onNavigate}>
            <UserRound aria-hidden="true" /> {label}
          </Link>
        </Button>
      )}
      <SignOutButton onSuccess={onNavigate} />
    </div>
  )
}
