import { searchWords } from '@/features/projects/catalog'
import { getPublicSupabaseClient, getSupabaseClient } from '@/services/supabase'
import type { Enums } from '@/types/database.types'
import {
  proposalPageSize,
  type ProposalKind,
  type ProposalStage,
} from './proposals'

export async function hasInterest(
  proposal: string,
  profile: string,
  signal: AbortSignal,
) {
  const { data, error } = await getSupabaseClient()
    .from('interests')
    .select('id')
    .eq('proposal_id', proposal)
    .eq('profile_id', profile)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  return Boolean(data)
}

export async function registerInterest(proposal: string) {
  const { error } = await getSupabaseClient()
    .from('interests')
    .insert({ proposal_id: proposal })
  if (error?.code === '23505') return 'duplicate'
  if (error) throw error
  return 'registered'
}

export type InterestFilters = {
  search: string
  kind: ProposalKind | ''
  stage: ProposalStage | ''
  role: Exclude<Enums<'account_role'>, 'admin'> | ''
  start: string
  end: string
}

export async function listInterests(
  filters: InterestFilters,
  page: number,
  signal: AbortSignal,
  profile?: string,
) {
  const { search, kind, stage, role, start, end } = filters
  const query = getSupabaseClient()
    .from('proposal_interest_details')
    .select(
      'id, proposal_id, title, description, kind, development_stage, created_at, display_name, role',
      { count: 'exact' },
    )
  if (profile) query.eq('profile_id', profile)
  if (kind) query.eq('kind', kind)
  if (stage) query.eq('development_stage', stage)
  if (role) query.eq('role', role)
  if (start) query.gte('created_at', `${start}T00:00:00Z`)
  if (end) query.lte('created_at', `${end}T23:59:59.999999Z`)
  for (const word of searchWords(search)) {
    if (profile) query.or(`title.ilike.%${word}%,description.ilike.%${word}%`)
    else query.ilike('title', `%${word}%`)
  }
  const offset = (page - 1) * proposalPageSize
  const { data, error, count, status } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range(offset, offset + proposalPageSize - 1)
    .abortSignal(signal)
  if (error && status !== 416) throw error
  return { items: data ?? [], count: count ?? 0 }
}

export async function readPublicProposalProject(
  proposal: string,
  signal: AbortSignal,
) {
  const { data, error } = await getPublicSupabaseClient()
    .from('published_proposal_projects')
    .select('project_id')
    .eq('proposal_id', proposal)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  return data?.project_id
}

export async function listLinkedProposals(
  project: string,
  page: number,
  signal: AbortSignal,
) {
  const offset = (page - 1) * proposalPageSize
  const { data, error, count, status } = await getSupabaseClient()
    .from('project_proposal_details')
    .select('proposal_id, title, kind, development_stage', { count: 'exact' })
    .eq('project_id', project)
    .order('title')
    .order('proposal_id')
    .range(offset, offset + proposalPageSize - 1)
    .abortSignal(signal)
  if (error && status !== 416) throw error
  return { items: data ?? [], count: count ?? 0 }
}

export async function selectProposal(proposal: string, project: string) {
  const { error } = await getSupabaseClient().rpc('select_proposal', {
    target_proposal_id: proposal,
    target_project_id: project,
  })
  if (error) throw error
}

export async function advanceProposal(
  proposal: string,
  nextStage: 'in_development' | 'completed',
) {
  const { error } = await getSupabaseClient().rpc('advance_proposal', {
    target_proposal_id: proposal,
    next_stage: nextStage,
  })
  if (error) throw error
}
