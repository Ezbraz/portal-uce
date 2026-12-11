import { useContext } from 'react'
import { AuthContext } from '@/features/auth/auth-context'

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('useAuth requer AuthProvider.')
  return auth
}
