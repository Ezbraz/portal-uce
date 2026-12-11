import { FunctionsHttpError } from '@supabase/supabase-js'
import { getPublicSupabaseClient, getSupabaseClient } from '@/services/supabase'
import type { Enums } from '@/types/database.types'

export const commentsPageSize = 10
export type CommentStatus = Enums<'moderation_status'>
export const commentStatuses = {
  pending: 'Pendente',
  approved: 'Aprovado',
  rejected: 'Rejeitado',
} as const
const dateFormat = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'medium',
  timeStyle: 'short',
})
export const commentDate = (value: string) => dateFormat.format(new Date(value))

export async function listPublicComments(
  project: string,
  page: number,
  signal: AbortSignal,
) {
  const start = (page - 1) * commentsPageSize
  const { data, error, count } = await getPublicSupabaseClient()
    .from('published_project_comments')
    .select('id, author_name, body, created_at', { count: 'exact' })
    .eq('project_id', project)
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + commentsPageSize - 1)
    .abortSignal(signal)
  if (error) throw error
  return { items: data, total: count ?? 0 }
}

export async function sendComment(
  projectId: string,
  fields: { name: string; comment: string; website: string },
) {
  const { data, error } = await getPublicSupabaseClient().functions.invoke<{
    code: string
  }>('receive-comment', {
    body: { projectId, ...fields },
    signal: AbortSignal.timeout(12000),
  })
  if (error instanceof FunctionsHttpError) {
    const status = error.context.status
    if (status === 429)
      return 'Limite de envios atingido. Aguarde um minuto e tente novamente.'
    if (status === 404)
      return 'Este projeto não está disponível para comentários.'
    if (status === 400 || status === 413)
      return 'Confira o nome e o tamanho do comentário.'
  }
  if (error || data?.code !== 'accepted')
    return 'Não foi possível confirmar o envio. Verifique sua conexão antes de tentar novamente.'
  return null
}

export async function listModerationProjects(signal: AbortSignal) {
  const client = getSupabaseClient()
  const projects: { id: string; title: string }[] = []
  for (let from = 0; ; from += 75) {
    const { data, error } = await client
      .from('projects')
      .select('id, published_version_id')
      .not('published_version_id', 'is', null)
      .order('id')
      .range(from, from + 74)
      .abortSignal(signal)
    if (error) throw error
    if (data.length) {
      const names = await client
        .from('published_projects')
        .select('id,title')
        .in(
          'id',
          data.map(({ id }) => id),
        )
        .abortSignal(signal)
      if (names.error) throw names.error
      const titles = new Map(names.data.map(({ id, title }) => [id, title]))
      projects.push(
        ...data.map(({ id }) => ({
          id,
          title: titles.get(id) ?? 'Projeto publicado',
        })),
      )
    }
    if (data.length < 75)
      return projects.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'))
  }
}

export async function listModeration(
  project: string,
  status: CommentStatus | '',
  page: number,
  signal: AbortSignal,
) {
  const start = (page - 1) * commentsPageSize
  const query = getSupabaseClient()
    .from('comments')
    .select(
      'id, project_id, author_name, body, created_at, moderation_status',
      { count: 'exact' },
    )
  if (project) query.eq('project_id', project)
  if (status) query.eq('moderation_status', status)
  const {
    data,
    count,
    error,
    status: httpStatus,
  } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + commentsPageSize - 1)
    .abortSignal(signal)
  if (error && httpStatus !== 416) throw error
  return { items: data ?? [], total: count ?? 0 }
}

export async function moderateComment(id: string, approve: boolean) {
  const { error } = await getSupabaseClient().rpc('moderate_comment', {
    target_comment_id: id,
    approve,
  })
  if (error) throw error
}
