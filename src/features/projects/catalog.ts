import { getPublicSupabaseClient } from '@/services/supabase'
import type { Tables } from '@/types/database.types'

export const pageSize = 12
const searchLimit = 120
const cardFields =
  'id, title, description, professor_name, disciplines(code, name)'

export type PublishedAsset = Tables<'published_project_assets'>

export function catalogId(value: string | null | undefined) {
  return value && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
    ? value
    : ''
}

export function searchWords(value: string) {
  // Only letters and digits reach ILIKE; grammar separators and wildcards become word breaks.
  return (
    value
      .slice(0, searchLimit)
      .normalize('NFC')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  ).slice(0, 8)
}

export function catalogFilters(params: URLSearchParams) {
  const rawPage = Number(params.get('pagina') ?? '1')
  return {
    search: (params.get('q') ?? '').slice(0, searchLimit),
    discipline: catalogId(params.get('disciplina')),
    professor: catalogId(params.get('professor')),
    term: catalogId(params.get('periodo')),
    page:
      Number.isInteger(rawPage) && rawPage >= 1 && rawPage <= 10000
        ? rawPage
        : 1,
  }
}

export async function listDisciplines(signal: AbortSignal) {
  const { data, error } = await getPublicSupabaseClient()
    .from('disciplines')
    .select('id, code, name')
    .order('code')
    .order('id')
    .abortSignal(signal)
  if (error) throw error
  return data
}

export async function listCatalogOptions(signal: AbortSignal) {
  const supabase = getPublicSupabaseClient()
  const [disciplines, terms, professors] = await Promise.all([
    listDisciplines(signal),
    supabase
      .from('academic_terms')
      .select('id, code')
      .order('starts_on', { ascending: false })
      .order('id')
      .abortSignal(signal),
    supabase
      .from('published_project_professors')
      .select('professor_catalog_id, professor_name')
      .order('professor_name')
      .order('professor_catalog_id')
      .abortSignal(signal),
  ])
  if (terms.error) throw terms.error
  if (professors.error) throw professors.error
  return { disciplines, terms: terms.data, professors: professors.data }
}

export async function listRecentProjects(signal: AbortSignal) {
  const { data, error } = await getPublicSupabaseClient()
    .from('published_projects')
    .select(cardFields)
    .order('published_at', { ascending: false })
    .order('id')
    .limit(3)
    .abortSignal(signal)
  if (error) throw error
  return data
}

export type CatalogCard = Awaited<ReturnType<typeof listRecentProjects>>[number]

export async function listProjects(
  filters: ReturnType<typeof catalogFilters>,
  signal: AbortSignal,
) {
  const query = getPublicSupabaseClient()
    .from('published_projects')
    .select(cardFields, { count: 'exact' })
  if (filters.discipline) query.eq('discipline_id', filters.discipline)
  if (filters.professor) query.eq('professor_catalog_id', filters.professor)
  if (filters.term) query.eq('academic_term_id', filters.term)
  for (const word of searchWords(filters.search))
    query.ilike('search_text', `%${word}%`)
  const start = (filters.page - 1) * pageSize
  const { data, error, count, status } = await query
    .order('created_at', { ascending: false })
    .order('id')
    .range(start, start + pageSize - 1)
    .abortSignal(signal)
  if (error && status === 416)
    return { projects: [], count: count ?? 0, outOfRange: true }
  if (error) throw error
  return { projects: data, count: count ?? 0, outOfRange: false }
}

export async function readProject(id: string, signal: AbortSignal) {
  if (!id) return null
  const client = getPublicSupabaseClient()
  const { data: project, error } = await client
    .from('published_projects')
    .select(
      'id, version_id, title, description, objectives, methodology, results, professor_name, student_names, target_audience, activities, partners, project_stage, starts_on, ends_on, disciplines(name, code), academic_terms(code)',
    )
    .eq('id', id)
    .abortSignal(signal)
    .maybeSingle()
  if (error) throw error
  if (!project?.version_id) return null
  const { data: assets, error: assetError } = await client
    .from('published_project_assets')
    .select('*')
    .eq('project_id', id)
    .eq('version_id', project.version_id)
    .order('created_at')
    .order('id')
    .abortSignal(signal)
  if (assetError) throw assetError
  return { project, assets }
}

export async function downloadMaterial(path: string, signal: AbortSignal) {
  const { data, error } = await getPublicSupabaseClient()
    .storage.from('uce-project-materials')
    .download(path, {}, { signal, cache: 'no-store' })
  if (error) throw error
  return data
}
