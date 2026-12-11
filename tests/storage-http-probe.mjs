import { pathToFileURL } from 'node:url'
import {
  isSupabasePublicUrl,
  isSupabasePublishableKey,
} from '../src/services/supabase-config.ts'

const bucket = 'uce-project-materials'
const uuid = '[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}'
const objectPath = new RegExp(`^${uuid}/${uuid}$`)
const userId = new RegExp(`^${uuid}$`, 'i')
const jwt = /^[\w-]+\.[\w-]+\.[\w-]+$/
const resultCodes = new Set([
  'NoSuchKey',
  'NoSuchBucket',
  'AccessDenied',
  'Unauthorized',
  'InvalidJWT',
  'not_found',
])
const contentTypes = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
])

async function get(origin, pathname, headers, fetcher) {
  return fetcher(new URL(pathname, origin), {
    method: 'GET',
    headers,
    redirect: 'error',
    cache: 'no-store',
    signal: AbortSignal.timeout(20000),
  })
}

async function describe(response, includeFile = true) {
  const result = { http: response.status }
  const requestId = response.headers.get('sb-request-id')
  if (requestId && userId.test(requestId)) result.requestId = requestId
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    if (resultCodes.has(body?.code)) result.code = body.code
    if (/^\d{3}$/.test(String(body?.statusCode)))
      result.storageStatus = Number(body.statusCode)
    return result
  }
  if (!includeFile) {
    await response.body?.cancel()
    return result
  }
  const mime = response.headers.get('content-type')?.split(';')[0]
  const expectedLength = Number(response.headers.get('content-length'))
  const maxDiagnosticBytes = 10 * 1024 * 1024
  if (
    !contentTypes.has(mime) ||
    expectedLength > maxDiagnosticBytes ||
    !response.body
  ) {
    await response.body?.cancel()
    return { ...result, unexpectedResponse: true }
  }
  result.mime = mime
  let bytes = 0
  const reader = response.body.getReader()
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return { ...result, bytes }
      bytes += value.byteLength
      if (bytes > maxDiagnosticBytes) {
        await reader.cancel()
        return { ...result, unexpectedResponse: true }
      }
    }
  } finally {
    reader.releaseLock()
  }
}

function decodeClaims(token) {
  try {
    return JSON.parse(
      Buffer.from(token.split('.')[1], 'base64url').toString('utf8'),
    )
  } catch {
    return null
  }
}

async function checkSession(origin, path, headers, token, fetcher) {
  const auth = await get(origin, '/auth/v1/user', headers, fetcher)
  const user = auth.ok ? await auth.json().catch(() => null) : null
  if (!auth.ok) await auth.body?.cancel()
  const claims = decodeClaims(token)
  const authUserConfirmed = typeof user?.id === 'string' && userId.test(user.id)
  const result = {
    authHttp: auth.status,
    authUserConfirmed,
    subjectMatchesAuthUser: authUserConfirmed && user.id === claims?.sub,
    tokenRoleAuthenticated: claims?.role === 'authenticated',
  }
  if (!authUserConfirmed) return result

  const query = new URLSearchParams({
    select: 'id',
    storage_path: `eq.${path}`,
    limit: '1',
  })
  const asset = await get(
    origin,
    `/rest/v1/project_assets?${query}`,
    headers,
    fetcher,
  )
  const rows = asset.ok ? await asset.json().catch(() => null) : null
  if (!asset.ok) await asset.body?.cancel()
  return {
    ...result,
    assetHttp: asset.status,
    assetVisible: Array.isArray(rows) ? rows.length > 0 : null,
  }
}

export async function probeStorage(
  { origin, path, publicKey, sessions, serverHeaders },
  fetcher = fetch,
) {
  if (
    !isSupabasePublicUrl(origin) ||
    !objectPath.test(path) ||
    !isSupabasePublishableKey(publicKey)
  )
    throw new Error('Invalid probe configuration')
  const roles = [
    ...Object.entries(sessions).map(([role, token]) => ({
      role,
      token,
      headers: { apikey: publicKey, Authorization: `Bearer ${token}` },
    })),
    {
      role: 'VISITANTE',
      headers: { apikey: publicKey, Authorization: `Bearer ${publicKey}` },
    },
    { role: 'VISITANTE_APENAS_APIKEY', headers: { apikey: publicKey } },
    ...(serverHeaders
      ? [{ role: 'OPERADOR_SERVIDOR', headers: serverHeaders }]
      : []),
  ]
  const results = []
  for (const { role, headers, token } of roles) {
    const legacy = await get(
      origin,
      `/storage/v1/object/${bucket}/${path}`,
      headers,
      fetcher,
    )
    const sdkRoute = await describe(legacy)
    const explicit = await get(
      origin,
      `/storage/v1/object/authenticated/${bucket}/${path}`,
      headers,
      fetcher,
    )
    const authenticatedRoute = await describe(explicit)
    const info = await get(
      origin,
      `/storage/v1/object/info/${bucket}/${path}`,
      headers,
      fetcher,
    )
    results.push({
      role,
      sdkRoute,
      authenticatedRoute,
      infoRoute: await describe(info, false),
      ...(token
        ? { session: await checkSession(origin, path, headers, token, fetcher) }
        : {}),
    })
  }
  return results
}

function privilegedHeaders(key) {
  if (!key) return undefined
  if (/^sb_secret_[\w-]+$/.test(key)) return { apikey: key }
  if (jwt.test(key) && decodeClaims(key)?.role === 'service_role')
    return { apikey: key, Authorization: `Bearer ${key}` }
  throw new Error('Invalid server key format')
}

async function main() {
  if (process.env.UCE_STORAGE_PROBE_ENABLE !== '1')
    throw new Error('Probe requires explicit opt-in')
  const sessions = {}
  for (const role of ['STUDENT', 'TEACHER', 'ADMIN', 'OUTSIDER']) {
    const token = process.env[`UCE_STORAGE_PROBE_${role}_JWT`]?.trim()
    if (!token) continue
    if (!jwt.test(token)) throw new Error('Invalid session format')
    sessions[role] = token
  }
  if (!Object.keys(sessions).length)
    throw new Error('At least one session is required')
  const report = await probeStorage({
    origin: process.env.UCE_STORAGE_PROBE_URL?.trim() ?? '',
    path: process.env.UCE_STORAGE_PROBE_PATH?.trim() ?? '',
    publicKey: process.env.UCE_STORAGE_PROBE_PUBLISHABLE_KEY?.trim() ?? '',
    sessions,
    serverHeaders: privilegedHeaders(
      process.env.UCE_STORAGE_PROBE_SERVER_KEY?.trim(),
    ),
  })
  console.log(JSON.stringify(report, null, 2))
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  main().catch(() => {
    console.error(
      'Sondagem interrompida. Confira a habilitação, a configuração e a conexão. Valores e corpos omitidos.',
    )
    process.exitCode = 1
  })
}
