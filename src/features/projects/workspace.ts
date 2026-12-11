import { getSupabaseClient } from '@/services/supabase'
import type { Database, Tables } from '@/types/database.types'
import { catalogId } from './catalog'

type Functions = Database['public']['Functions']
type Project = Tables<'projects'>
export type Version = Tables<'project_versions'>
export type Term = Tables<'academic_terms'>
export type TeamMember = Functions['read_project_team']['Returns'][number]
const db = getSupabaseClient

export async function listTerms(signal: AbortSignal) {
  const { data, error } = await db()
    .from('academic_terms')
    .select('*')
    .order('starts_on', { ascending: false })
    .abortSignal(signal)
  if (error) throw error
  return data
}

export async function listProfessors(signal: AbortSignal) {
  const { data, error } = await db()
    .from('project_people')
    .select('id, display_name')
    .eq('role', 'professor')
    .order('display_name')
    .abortSignal(signal)
  if (error) throw error
  return data
}

export async function searchProjectStudents(
  project: string,
  name: string,
  signal: AbortSignal,
) {
  if (name.length < 3) return []
  const { data, error } = await db()
    .rpc('search_project_students', {
      target_project_id: project,
      search_name: name,
    })
    .abortSignal(signal)
  if (error) throw error
  return data
}

export async function loadReferences(signal: AbortSignal) {
  const [disciplines, terms, professors] = await Promise.all([
    db()
      .from('disciplines')
      .select('id, name')
      .order('code')
      .abortSignal(signal),
    listTerms(signal),
    listProfessors(signal),
  ])
  if (disciplines.error) throw disciplines.error
  return { disciplines: disciplines.data, terms, professors }
}

const projectFields = '*, disciplines(name), academic_terms(code)'
export async function listWorkspace(
  signal: AbortSignal,
  {
    studentId,
    professorNames = true,
  }: { studentId?: string; professorNames?: boolean } = {},
) {
  const client = db()
  const professors = professorNames ? await listProfessors(signal) : []
  const size = 50
  const rows = []
  for (let start = 0; ; start += size) {
    const { data, error } = await client
      .from('projects')
      .select(projectFields)
      .order('updated_at', { ascending: false })
      .order('id')
      .range(start, start + size - 1)
      .abortSignal(signal)
    if (error) throw error
    const ids = data.flatMap((project) =>
      [project.working_version_id, project.published_version_id].filter(
        (value): value is string => Boolean(value),
      ),
    )
    const [versions, membership] = await Promise.all([
      ids.length
        ? client
            .from('project_versions')
            .select('id, title, status')
            .in('id', ids)
            .abortSignal(signal)
        : null,
      studentId && data.length
        ? client
            .from('project_members')
            .select('project_id')
            .eq('profile_id', studentId)
            .eq('can_edit', true)
            .in(
              'project_id',
              data.map(({ id }) => id),
            )
            .abortSignal(signal)
        : null,
    ])
    if (versions?.error) throw versions.error
    if (membership?.error) throw membership.error
    const editableIds = new Set(
      membership?.data?.map(({ project_id }) => project_id),
    )
    const byId = new Map(
      versions?.data?.map((version) => [version.id, version]),
    )
    rows.push(
      ...data.map((project) => ({
        project,
        canEdit: editableIds.has(project.id),
        working: byId.get(project.working_version_id ?? ''),
        published: byId.get(project.published_version_id ?? ''),
        professor: professors.find(
          ({ id }) => id === project.responsible_professor_id,
        )?.display_name,
      })),
    )
    if (data.length < size) return rows
  }
}

export async function readWorkspace(rawId: string, signal: AbortSignal) {
  const id = catalogId(rawId)
  if (!id) return null
  const client = db()
  const { data: project, error } = await client
    .from('projects')
    .select(projectFields)
    .eq('id', id)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  if (!project) return null
  const ids = [project.working_version_id, project.published_version_id].filter(
    (value): value is string => Boolean(value),
  )
  const [versions, team, assets] = await Promise.all([
    client
      .from('project_versions')
      .select('*')
      .eq('project_id', id)
      .in('id', ids)
      .abortSignal(signal),
    client
      .rpc('read_project_team', { target_project_id: id })
      .abortSignal(signal),
    client
      .from('project_assets')
      .select('*')
      .in('version_id', ids)
      .order('created_at')
      .order('id')
      .abortSignal(signal),
  ])
  if (versions.error) throw versions.error
  if (team.error) throw team.error
  if (assets.error) throw assets.error
  return {
    project,
    working: versions.data.find(
      (version) => version.id === project.working_version_id,
    ),
    published: versions.data.find(
      (version) => version.id === project.published_version_id,
    ),
    team: team.data,
    assets: assets.data,
  }
}

export type Workspace = NonNullable<Awaited<ReturnType<typeof readWorkspace>>>

async function rpc<Name extends keyof Functions>(
  name: Name,
  args: Functions[Name]['Args'],
) {
  const { data, error } = await db().rpc(name, args)
  if (error) throw error
  return data
}

export const createProject = (args: Functions['create_project']['Args']) =>
  rpc('create_project', args)
export const saveProjectWork = (args: Functions['save_project_work']['Args']) =>
  rpc('save_project_work', args)
export const openRevision = (id: string) =>
  rpc('open_project_revision', { target_project_id: id })
export const reviewVersion = (
  args: Functions['review_project_version']['Args'],
) => rpc('review_project_version', args)
export const setProjectMember = (
  args: Functions['set_project_member']['Args'],
) => rpc('set_project_member', args)
export const assignProfessor = (
  args: Functions['assign_responsible_professor']['Args'],
) => rpc('assign_responsible_professor', args)
export const addProjectAsset = (args: Functions['add_project_asset']['Args']) =>
  rpc('add_project_asset', args)
export const removeProjectAsset = (
  args: Functions['remove_project_asset']['Args'],
) => rpc('remove_project_asset', args)
export const saveTerm = (args: Functions['save_academic_term']['Args']) =>
  rpc('save_academic_term', args)

export function projectStatus(
  project: Pick<Project, 'published_version_id'>,
  working?: Pick<Version, 'status'>,
) {
  if (!working) return project.published_version_id ? 'Publicado' : 'Rascunho'
  const labels = {
    draft: 'Rascunho',
    in_review: 'Aguardando avaliação',
    changes_requested: 'Ajustes solicitados',
    approved: 'Publicado',
  }
  return project.published_version_id
    ? `Atualização pendente · ${labels[working.status]}`
    : labels[working.status]
}

export function workflowError(error: unknown) {
  const code =
    typeof error === 'object' && error && 'code' in error
      ? error.code
      : undefined
  if (code === '42501') return 'Sua conta não tem permissão para esta operação.'
  if (code === '40001' || code === '23514')
    return 'A operação não é válida no estado atual. Confira os dados e atualize o projeto antes de tentar novamente.'
  if (code === '23505')
    return 'Já existe um registro com esse valor. Confira os dados cadastrados.'
  if (code === '23503' || code === 'P0002')
    return 'O registro informado não está disponível.'
  return 'Não foi possível confirmar a operação. Verifique a conexão e consulte o estado atualizado antes de repetir.'
}
