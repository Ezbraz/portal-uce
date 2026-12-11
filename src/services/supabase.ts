import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import {
  isSupabasePublicUrl,
  isSupabasePublishableKey,
} from '@/services/supabase-config'
import type { Database } from '@/types/database.types'

let client: SupabaseClient<Database> | undefined
let publicClient: SupabaseClient<Database> | undefined

function configuration() {
  const url = import.meta.env.VITE_SUPABASE_URL?.trim()
  const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (!url || !key) {
    throw new Error(
      'Configure VITE_SUPABASE_URL e VITE_SUPABASE_PUBLISHABLE_KEY para acessar o Supabase.',
    )
  }

  if (!isSupabasePublicUrl(url)) {
    throw new Error(
      'VITE_SUPABASE_URL deve conter somente a origem pública do Supabase.',
    )
  }

  if (!isSupabasePublishableKey(key)) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY deve conter uma chave publicável do Supabase.',
    )
  }

  return { url, key }
}

export function getSupabaseClient(): SupabaseClient<Database> {
  if (client) return client
  const { url, key } = configuration()
  client = createClient<Database>(url, key, {
    auth: { detectSessionInUrl: false },
  })
  return client
}

export function getPublicSupabaseClient(): SupabaseClient<Database> {
  if (publicClient) return publicClient
  const { url, key } = configuration()
  publicClient = createClient<Database>(url, key, {
    accessToken: async () => null,
  })
  return publicClient
}
