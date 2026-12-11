import { serverRpc } from '../_shared/public-ingress.mjs'
import { receiveComment } from './handler.mjs'

const origins = new Set(
  (Deno.env.get('UCE_PUBLIC_INGRESS_ORIGINS') ?? '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
)
let secret
try {
  secret = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default
} catch {
  // Legacy installations can use the injected service role key.
}
const rpc = serverRpc({
  baseUrl: Deno.env.get('SUPABASE_URL'),
  key:
    typeof secret === 'string' && secret
      ? secret
      : Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
})
Deno.serve(receiveComment({ origins, rpc }))
