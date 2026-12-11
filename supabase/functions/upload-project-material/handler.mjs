import { IngressError } from '../_shared/public-ingress.mjs'
import { validMaterialContent } from './file-formats.mjs'

export const maxMaterialBytes = 5242880
const formats = new Map([
  ['jpg', 'image/jpeg'],
  ['jpeg', 'image/jpeg'],
  ['png', 'image/png'],
  ['webp', 'image/webp'],
  ['pdf', 'application/pdf'],
])
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const invalid = () => new IngressError(400, 'invalid_file')

function metadata(headers) {
  const project = headers.get('x-material-project')
  const version = headers.get('x-material-version')
  const replacement = headers.get('x-material-replace')
  const mime = headers.get('content-type')
  const size = Number(headers.get('x-material-size'))
  const extension = headers.get('x-material-extension')?.toLowerCase()
  const contentLength = headers.get('content-length')
  if (size > maxMaterialBytes || Number(contentLength) > maxMaterialBytes)
    throw new IngressError(413, 'file_too_large')
  if (
    !uuid.test(project ?? '') ||
    !uuid.test(version ?? '') ||
    (replacement !== null && !uuid.test(replacement)) ||
    !Number.isInteger(size) ||
    size <= 0 ||
    (contentLength !== null && size !== Number(contentLength)) ||
    headers.has('content-encoding')
  )
    throw invalid()
  if (!mime || formats.get(extension) !== mime)
    throw new IngressError(415, 'invalid_format')
  let label
  try {
    label = decodeURIComponent(headers.get('x-material-label') ?? '').trim()
  } catch {
    throw invalid()
  }
  if (
    !label ||
    [...label].length > 160 ||
    /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(label)
  )
    throw invalid()
  return {
    project: project.toLowerCase(),
    version: version.toLowerCase(),
    replacement,
    mime,
    size,
    label,
  }
}

async function readBytes(request, size) {
  if (!request.body) throw invalid()
  const reader = request.body.getReader()
  const result = new Uint8Array(size)
  let offset = 0
  let timedOut = false
  const deadline = setTimeout(() => {
    timedOut = true
    void reader.cancel().catch(() => {})
  }, 15000)
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (timedOut) throw new IngressError(408, 'upload_timeout')
      if (done) break
      if (offset + value.byteLength > maxMaterialBytes)
        throw new IngressError(413, 'file_too_large')
      if (offset + value.byteLength > size) throw invalid()
      result.set(value, offset)
      offset += value.byteLength
    }
    if (offset !== size) throw invalid()
    return result
  } catch (error) {
    void reader.cancel().catch(() => {})
    if (error instanceof IngressError) throw error
    throw invalid()
  } finally {
    clearTimeout(deadline)
    reader.releaseLock()
  }
}

export function uploadProjectMaterial({ origins, identify, rpc, write }) {
  return async (request) => {
    const origin = request.headers.get('origin')
    const headers = { Vary: 'Origin', 'Cache-Control': 'no-store' }
    const json = (status, code) => Response.json({ code }, { status, headers })
    if (origin !== null && !origins.has(origin))
      return json(403, 'origin_not_allowed')
    if (origin !== null) headers['Access-Control-Allow-Origin'] = origin
    headers['Access-Control-Allow-Methods'] = 'POST, OPTIONS'
    headers['Access-Control-Allow-Headers'] =
      'authorization, apikey, content-type, x-client-info, x-region, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version, x-material-project, x-material-version, x-material-replace, x-material-size, x-material-label, x-material-extension'
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers })
    if (request.method !== 'POST') return json(405, 'method_not_allowed')
    try {
      const bearer =
        /^Bearer ([A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+)$/.exec(
          request.headers.get('authorization') ?? '',
        )
      if (!bearer) return json(401, 'authentication_required')
      const actor = await identify(bearer[1])
      if (!actor || !uuid.test(actor))
        return json(401, 'authentication_required')
      const { project, version, replacement, mime, size, label } = metadata(
        request.headers,
      )
      const operation = await rpc('prepare_material_upload', {
        actor,
        target_project_id: project,
        target_version_id: version,
        content_type: mime,
        content_size: size,
        material_label: label,
        ...(replacement ? { replacement_id: replacement } : {}),
      })
      if (typeof operation !== 'string' || !uuid.test(operation))
        throw new Error('Invalid operation')
      const file = await readBytes(request, size)
      if (!(await validMaterialContent(file, mime)))
        return json(415, 'invalid_format')
      await write(`${version}/${operation.toLowerCase()}`, mime, file)
      // A lost response may follow a successful commit. The handler never deletes the object.
      const asset = await rpc('complete_material_upload', {
        actor,
        operation_id: operation,
      })
      if (!asset || !uuid.test(asset.id))
        throw new Error('Invalid material result')
      return Response.json({ asset }, { status: 201, headers })
    } catch (error) {
      if (error instanceof IngressError) return json(error.status, error.code)
      return json(503, 'result_unconfirmed')
    }
  }
}
