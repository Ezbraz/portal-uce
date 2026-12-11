import type { QueryData } from '@supabase/supabase-js'
import type { AccountRole, AccountStatus } from '@/features/auth/auth-context'
import { getSupabaseClient } from '@/services/supabase'

export const usersPageSize = 20

function usersQuery() {
  return getSupabaseClient()
    .from('profiles')
    .select(
      'id, display_name, role, status, profile_academic_data(enrollment_number, academic_program)',
      { count: 'exact' },
    )
}

export type ManagedUser = QueryData<ReturnType<typeof usersQuery>>[number]

export async function listUsers(
  filters: {
    name: string
    role: AccountRole | ''
    status: AccountStatus | ''
    page: number
  },
  signal: AbortSignal,
) {
  const query = usersQuery()
  if (filters.name.trim()) {
    const name = filters.name.trim().replace(/[\\%_*]/g, (char) => `\\${char}`)
    query.ilike('display_name', `%${name}%`)
  }
  if (filters.role) query.eq('role', filters.role)
  if (filters.status) query.eq('status', filters.status)
  const start = (filters.page - 1) * usersPageSize
  const { data, count, error } = await query
    .order('display_name')
    .order('id')
    .range(start, start + usersPageSize - 1)
    .abortSignal(signal)
  if (error) throw error
  return { users: data, count: count ?? 0 }
}

export async function setUserAccess(
  userId: string,
  role: AccountRole,
  status: AccountStatus,
) {
  const { error } = await getSupabaseClient().rpc('set_account_access', {
    target_profile_id: userId,
    new_role: role,
    new_status: status,
  })
  if (error) throw error
}
