export class IngressError extends Error {
  constructor(status, code) {
    super(code)
    this.status = status
    this.code = code
  }
}

async function readJson(request, maxBytes, bodyTimeoutMs) {
  if (
    request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !==
    'application/json'
  ) {
    throw new IngressError(415, 'unsupported_media_type')
  }
  const length = request.headers.get('content-length')
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > maxBytes)) {
    throw new IngressError(413, 'payload_too_large')
  }
  if (!request.body) throw new IngressError(400, 'invalid_request')
  const reader = request.body.getReader()
  const decoder = new TextDecoder('utf-8', { fatal: true })
  let size = 0
  let raw = ''
  let timedOut = false
  const timeout = setTimeout(() => {
    timedOut = true
    void reader.cancel().catch(() => {})
  }, bodyTimeoutMs)
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (timedOut) throw new IngressError(408, 'body_timeout')
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        void reader.cancel().catch(() => {})
        throw new IngressError(413, 'payload_too_large')
      }
      raw += decoder.decode(value, { stream: true })
    }
    return JSON.parse(raw + decoder.decode())
  } catch (cause) {
    if (cause instanceof IngressError) throw cause
    void reader.cancel().catch(() => {})
    throw new IngressError(400, 'invalid_request')
  } finally {
    clearTimeout(timeout)
    reader.releaseLock()
  }
}

export function publicIngress({
  origins,
  accept,
  maxBytes = 20 * 1024,
  bodyTimeoutMs = 10000,
}) {
  return async (request) => {
    const origin = request.headers.get('origin')
    const allowed = origin !== null && origins.has(origin)
    const headers = {
      Vary: 'Origin',
      'Cache-Control': 'no-store',
      ...(allowed
        ? {
            'Access-Control-Allow-Origin': origin,
            'Access-Control-Allow-Methods': 'POST, OPTIONS',
            'Access-Control-Allow-Headers':
              'authorization, apikey, content-type, x-client-info, x-region, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
          }
        : {}),
    }
    const json = (status, code, extra = {}) =>
      Response.json({ code }, { status, headers: { ...headers, ...extra } })
    if (!allowed) return json(403, 'origin_not_allowed')
    if (request.method === 'OPTIONS')
      return new Response(null, { status: 204, headers })
    if (request.method !== 'POST')
      return json(405, 'method_not_allowed', { Allow: 'POST, OPTIONS' })
    try {
      const outcome = await accept(
        await readJson(request, maxBytes, bodyTimeoutMs),
      )
      if (outcome === 'accepted') return json(202, 'accepted')
      if (outcome === 'rate_limited')
        return json(429, 'rate_limited', {
          'Retry-After': '60',
          'Access-Control-Expose-Headers': 'Retry-After',
        })
      if (outcome === 'unavailable') return json(404, 'project_unavailable')
      return json(503, 'temporarily_unavailable')
    } catch (cause) {
      if (cause instanceof IngressError) return json(cause.status, cause.code)
      return json(503, 'temporarily_unavailable')
    }
  }
}

export function ingressEnvironment(env) {
  const origins = new Set(
    (env.get('UCE_PUBLIC_INGRESS_ORIGINS') ?? '')
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean),
  )
  let secret
  try {
    secret = JSON.parse(env.get('SUPABASE_SECRET_KEYS') ?? '{}').default
  } catch {
    // Legacy installations can use the injected service role key.
  }
  return {
    origins,
    rpc: serverRpc({
      baseUrl: env.get('SUPABASE_URL'),
      key:
        typeof secret === 'string' && secret
          ? secret
          : env.get('SUPABASE_SERVICE_ROLE_KEY'),
    }),
  }
}

export function serverRpc({ baseUrl, key, fetcher = fetch }) {
  return async (name, args) => {
    if (!baseUrl || !key) throw new Error('Missing server configuration')
    const response = await fetcher(new URL(`/rest/v1/rpc/${name}`, baseUrl), {
      method: 'POST',
      headers: {
        apikey: key,
        'Content-Type': 'application/json',
        ...(key.startsWith('sb_secret_')
          ? {}
          : { Authorization: `Bearer ${key}` }),
      },
      body: JSON.stringify(args),
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
    })
    if (!response.ok) throw new Error('Ingress RPC failed')
    return response.json()
  }
}
