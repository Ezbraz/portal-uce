import type { AccountRole, AuthState } from '@/features/auth/auth-context'

export const roleArea = {
  student: 'estudante',
  professor: 'professor',
  admin: 'admin',
} as const satisfies Record<AccountRole, string>
export const roleLabels = {
  student: 'Estudante',
  professor: 'Professor',
  admin: 'Administrador',
} as const
export const accountStatusLabels = {
  pending: 'Aguardando aprovação',
  approved: 'Aprovada',
  disabled: 'Desativada',
} as const

export function accountDestination(state: AuthState): string | undefined {
  if (state.status === 'recovery') return '/redefinir-senha'
  if (state.status === 'blocked' || (state.status === 'error' && state.session))
    return '/situacao-conta'
  if (state.status !== 'ready') return undefined
  if (state.profile.status === 'pending') return '/aguardando-aprovacao'
  return `/${roleArea[state.profile.role]}`
}
