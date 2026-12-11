import { FunctionsHttpError } from '@supabase/supabase-js'
import { catalogId, searchWords } from '@/features/projects/catalog'
import { getPublicSupabaseClient, getSupabaseClient } from '@/services/supabase'
import type { Enums } from '@/types/database.types'

export const proposalKinds = {
  topic_suggestion: 'Sugestão de tema',
  project_service_request: 'Solicitação de projeto ou serviço',
} satisfies Record<Enums<'proposal_kind'>, string>

export const proposalStages = {
  available: 'Disponível',
  under_evaluation: 'Em avaliação',
  in_development: 'Em desenvolvimento',
  completed: 'Concluída',
} satisfies Record<Enums<'proposal_stage'>, string>

export const moderationStatuses = {
  pending: 'Pendente',
  approved: 'Aprovada',
  rejected: 'Rejeitada',
} satisfies Record<Enums<'moderation_status'>, string>

export type ProposalKind = keyof typeof proposalKinds
export type ProposalStage = keyof typeof proposalStages
export type ProposalModeration = keyof typeof moderationStatuses
export const proposalPageSize = 12
const publicFields =
  'id, title, description, kind, development_stage, created_at'
const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeZone: 'UTC',
})
export const proposalDate = (value: string) =>
  dateFormat.format(new Date(value))

export function filterValue<T extends Record<string, string>>(
  value: string | null,
  options: T,
): Extract<keyof T, string> | '' {
  return value && Object.hasOwn(options, value)
    ? (value as Extract<keyof T, string>)
    : ''
}

export function proposalFilters(params: URLSearchParams) {
  const page = Number(params.get('pagina') ?? '1')
  return {
    search: (params.get('q') ?? '').slice(0, 120),
    kind: filterValue(params.get('tipo'), proposalKinds),
    stage: filterValue(params.get('situacao'), proposalStages),
    oldest: params.get('ordem') === 'antigas',
    page: Number.isInteger(page) && page >= 1 && page <= 10000 ? page : 1,
  }
}

export async function listProposals(
  filters: ReturnType<typeof proposalFilters>,
  signal: AbortSignal,
  client = getPublicSupabaseClient(),
) {
  const query = client
    .from('approved_proposals')
    .select(publicFields, { count: 'exact' })
  if (filters.kind) query.eq('kind', filters.kind)
  if (filters.stage) query.eq('development_stage', filters.stage)
  for (const word of searchWords(filters.search))
    query.or(`title.ilike.%${word}%,description.ilike.%${word}%`)
  const start = (filters.page - 1) * proposalPageSize
  const { data, error, count, status } = await query
    .order('created_at', { ascending: filters.oldest })
    .order('id')
    .range(start, start + proposalPageSize - 1)
    .abortSignal(signal)
  if (error && status !== 416) throw error
  return { items: data ?? [], count: count ?? 0 }
}

export async function readProposal(value: string, signal: AbortSignal) {
  const id = catalogId(value)
  if (!id) return null
  const { data, error } = await getPublicSupabaseClient()
    .from('approved_proposals')
    .select(publicFields)
    .eq('id', id)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  return data
}

export type PublicProposal = NonNullable<
  Awaited<ReturnType<typeof readProposal>>
>

export async function sendProposal(fields: {
  kind: ProposalKind
  title: string
  description: string
  contactName: string
  contactEmail: string
  website: string
}) {
  const { data, error } = await getPublicSupabaseClient().functions.invoke<{
    code: string
  }>('receive-proposal', {
    body: fields,
    signal: AbortSignal.timeout(12000),
  })
  if (error instanceof FunctionsHttpError) {
    if (error.context.status === 429)
      return 'Limite de envios atingido. Aguarde um minuto e tente novamente.'
    if ([400, 413].includes(error.context.status))
      return 'Confira o tamanho dos campos e o formato do e-mail.'
  }
  if (error || data?.code !== 'accepted')
    return 'Não foi possível confirmar o envio. Verifique sua conexão antes de tentar novamente.'
  return null
}

export async function listProposalModeration(
  {
    kind,
    moderation,
    date,
    page,
  }: {
    kind: ProposalKind | ''
    moderation: ProposalModeration | ''
    date: string
    page: number
  },
  signal: AbortSignal,
) {
  const query = getSupabaseClient()
    .from('proposals')
    .select(
      'id, kind, title, description, moderation_status, created_at, proposal_contacts(contact_name, contact_email)',
      { count: 'exact' },
    )
  if (kind) query.eq('kind', kind)
  if (moderation) query.eq('moderation_status', moderation)
  if (date) {
    const nextDay = new Date(`${date}T00:00:00Z`)
    nextDay.setUTCDate(nextDay.getUTCDate() + 1)
    query
      .gte('created_at', `${date}T00:00:00Z`)
      .lt('created_at', nextDay.toISOString())
  }
  const start = (page - 1) * proposalPageSize
  const { data, count, error, status } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + proposalPageSize - 1)
    .abortSignal(signal)
  if (error && status !== 416) throw error
  return { items: data ?? [], count: count ?? 0 }
}

export async function moderateProposal(id: string, approve: boolean) {
  const { error } = await getSupabaseClient().rpc('moderate_proposal', {
    target_proposal_id: id,
    approve,
  })
  if (error) throw error
}
