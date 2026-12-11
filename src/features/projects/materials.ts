import { FunctionsHttpError } from '@supabase/supabase-js'
import { getPublicSupabaseClient, getSupabaseClient } from '@/services/supabase'
import type { Tables } from '@/types/database.types'

export const maxMaterialBytes = 5242880
export const materialFormats = {
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  pdf: 'application/pdf',
} as const

export function materialFile(file: File) {
  const extension = /\.([a-z0-9]+)$/i.exec(file.name)?.[1]?.toLowerCase()
  const mime =
    extension && Object.hasOwn(materialFormats, extension)
      ? materialFormats[extension as keyof typeof materialFormats]
      : ''
  if (file.size > maxMaterialBytes)
    throw new Error('O arquivo excede o limite de 5 MB.')
  if (!file.size) throw new Error('O arquivo está vazio.')
  if (!mime || (file.type && file.type.toLowerCase() !== mime))
    throw new Error(
      'Selecione um arquivo JPEG, PNG, WebP ou PDF com extensão compatível.',
    )
  return { mime, extension: extension ?? '' }
}

const messages: Record<string, string> = {
  authentication_required: 'Entre novamente para enviar materiais.',
  edit_forbidden: 'Sua conta não pode editar os materiais desta versão.',
  version_or_object_changed:
    'A versão ou o material mudou durante o envio. Consulte os materiais antes de repetir.',
  material_limit:
    'Esta versão já tem 12 arquivos. Remova ou substitua um deles.',
  upload_limit: 'Limite de envios atingido. Tente novamente mais tarde.',
  file_too_large: 'O arquivo excede o limite de 5 MB.',
  invalid_format:
    'O conteúdo não corresponde a um JPEG, PNG, WebP ou PDF válido.',
  invalid_file: 'Confira o arquivo e a legenda antes de enviar.',
  upload_timeout:
    'O envio demorou demais. Consulte os materiais antes de repetir.',
}

export async function uploadMaterial({
  project,
  version,
  file,
  label,
  replacement,
}: {
  project: string
  version: string
  file: File
  label: string
  replacement?: string
}) {
  const { mime, extension } = materialFile(file)
  const { data, error } = await getSupabaseClient().functions.invoke<{
    asset: Tables<'project_assets'>
  }>('upload-project-material', {
    body: file,
    headers: {
      'Content-Type': mime,
      'x-material-project': project,
      'x-material-version': version,
      'x-material-label': encodeURIComponent(label),
      'x-material-size': String(file.size),
      'x-material-extension': extension,
      ...(replacement ? { 'x-material-replace': replacement } : {}),
    },
    signal: AbortSignal.timeout(65000),
  })
  if (error instanceof FunctionsHttpError) {
    const response = error.context
    const code = (await response.json().catch(() => ({}))).code
    if (typeof code === 'string' && Object.hasOwn(messages, code))
      throw new Error(messages[code])
    if (response.status === 401)
      throw new Error(messages.authentication_required)
    if (response.status === 413) throw new Error(messages.file_too_large)
    if (response.status === 429) throw new Error(messages.upload_limit)
  }
  if (error || !data?.asset?.id || data.asset.version_id !== version)
    throw new Error(
      'Não foi possível confirmar o envio. Atualize a lista de materiais antes de tentar novamente.',
    )
  return data.asset
}

export async function listVersionMaterials(version: string) {
  const { data, error } = await getSupabaseClient()
    .from('project_assets')
    .select('*')
    .eq('version_id', version)
    .order('created_at')
    .order('id')
  if (error) throw error
  return data
}

export async function downloadMaterial(
  path: string,
  signal: AbortSignal,
  privateAccess: boolean,
) {
  const client = privateAccess ? getSupabaseClient() : getPublicSupabaseClient()
  const { data, error } = await client.storage
    .from('uce-project-materials')
    .download(path, {}, { signal, cache: 'no-store' })
  if (error) throw error
  return data
}
