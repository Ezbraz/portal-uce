import type { z } from 'zod'
import type { academicSchema } from '@/features/auth/auth-schemas'
import { getSupabaseClient } from '@/services/supabase'

export async function readAcademicData(userId: string, signal: AbortSignal) {
  const { data, error } = await getSupabaseClient()
    .from('profile_academic_data')
    .select('enrollment_number, academic_program')
    .eq('profile_id', userId)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  return {
    enrollment: data?.enrollment_number ?? '',
    program: data?.academic_program ?? '',
  }
}

export async function saveAcademicData(
  userId: string,
  values: z.infer<typeof academicSchema>,
) {
  const table = getSupabaseClient().from('profile_academic_data')
  const fields = {
    enrollment_number: values.enrollment,
    academic_program: values.program,
  }
  const updated = await table
    .update(fields)
    .eq('profile_id', userId)
    .select('profile_id')
    .maybeSingle()
  if (updated.error) throw updated.error
  if (updated.data) return

  // PostgREST upsert would also update profile_id, a column the owner cannot change.
  const inserted = await table.insert({ profile_id: userId, ...fields })
  if (!inserted.error) return
  if (inserted.error.code !== '23505') throw inserted.error
  const concurrent = await table
    .update(fields)
    .eq('profile_id', userId)
    .select('profile_id')
    .single()
  if (concurrent.error) throw concurrent.error
}

export async function saveDisplayName(userId: string, displayName: string) {
  const { error } = await getSupabaseClient()
    .from('profiles')
    .update({ display_name: displayName })
    .eq('id', userId)
    .select('id')
    .single()
  if (error) throw error
}
