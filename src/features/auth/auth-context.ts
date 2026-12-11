import type { Session } from '@supabase/supabase-js'
import { createContext } from 'react'
import type { Tables, Enums } from '@/types/database.types'

export type AccountRole = Enums<'account_role'>
export type AccountStatus = Enums<'account_status'>
export type Profile = Pick<
  Tables<'profiles'>,
  'id' | 'display_name' | 'role' | 'status'
>

export type AuthState =
  | { status: 'initializing'; session: null }
  | { status: 'anonymous'; session: null; expired: boolean }
  | { status: 'loading'; session: Session }
  | { status: 'error'; session: Session | null; message: string }
  | { status: 'blocked'; session: Session }
  | { status: 'recovery'; session: Session }
  | { status: 'ready'; session: Session; profile: Profile }

export const AuthContext = createContext<{
  state: AuthState
  refresh: () => void
  signOut: () => Promise<void>
} | null>(null)
