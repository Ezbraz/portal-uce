import { IngressError } from '../_shared/public-ingress.mjs'

function namedKey(env, name, fallback) {
  try {
    return JSON.parse(env.get(name) ?? '{}').default || env.get(fallback)
  } catch {
    return env.get(fallback)
  }
}

export function materialServer(env, fetcher = fetch) {
  const base = env.get('SUPABASE_URL')
  const secret = namedKey(
    env,
    'SUPABASE_SECRET_KEYS',
    'SUPABASE_SERVICE_ROLE_KEY',
  )
  const publishable =
    namedKey(env, 'SUPABASE_PUBLISHABLE_KEYS', 'SUPABASE_ANON_KEY') ||
    env.get('SUPABASE_PUBLISHABLE_KEY') ||
    secret
  const origins = new Set(
    (env.get('UCE_MATERIAL_UPLOAD_ORIGINS') ?? '')
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean),
  )

  function serverHeaders(mime) {
    if (!secret) throw new Error('Missing upload configuration')
    return {
      apikey: secret,
      'Content-Type': mime,
      ...(secret.startsWith('sb_secret_')
        ? {}
        : { Authorization: `Bearer ${secret}` }),
    }
  }
  function call(path, init, timeout = 8000) {
    return fetcher(new URL(path, base), {
      ...init,
      redirect: 'error',
      signal: AbortSignal.timeout(timeout),
    })
  }
  return {
    origins,
    async identify(token) {
      if (!publishable) throw new Error('Missing Auth configuration')
      const response = await call('/auth/v1/user', {
        headers: { apikey: publishable, Authorization: `Bearer ${token}` },
      })
      if ([401, 403].includes(response.status)) return null
      if (!response.ok) throw new Error('Auth unavailable')
      const user = await response.json()
      return user.is_anonymous === true || user.aud !== 'authenticated'
        ? null
        : user.id
    },
    async rpc(name, args) {
      const response = await call(`/rest/v1/rpc/${name}`, {
        method: 'POST',
        headers: serverHeaders('application/json'),
        body: JSON.stringify(args),
      })
      if (response.ok) {
        const data = await response.json()
        return Array.isArray(data) && data.length === 1 ? data[0] : data
      }
      const { code } = await response.json().catch(() => ({}))
      if (code === '42501') throw new IngressError(403, 'edit_forbidden')
      if (code === '23514')
        throw new IngressError(409, 'version_or_object_changed')
      if (code === 'PT422') throw new IngressError(422, 'material_limit')
      if (code === 'PT429') throw new IngressError(429, 'upload_limit')
      throw new Error('Upload RPC unavailable')
    },
    async write(path, mime, bytes) {
      const response = await call(
        `/storage/v1/object/uce-project-materials/${path}`,
        {
          method: 'POST',
          headers: {
            ...serverHeaders(mime),
            'x-upsert': 'false',
            'Cache-Control': 'no-store',
          },
          body: bytes,
        },
        20000,
      )
      if (!response.ok) throw new Error('Storage write unconfirmed')
      await response.body?.cancel()
    },
  }
}
