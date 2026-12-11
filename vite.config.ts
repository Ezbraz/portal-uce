import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import {
  isSupabasePublicUrl,
  isSupabasePublishableKey,
} from './src/services/supabase-config.ts'

const projectRoot = fileURLToPath(new URL('.', import.meta.url))

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, 'VITE_SUPABASE_')
  const url = env.VITE_SUPABASE_URL?.trim()
  if (url && !isSupabasePublicUrl(url)) {
    throw new Error(
      'VITE_SUPABASE_URL deve conter somente a origem pública do Supabase.',
    )
  }
  const key = env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  if (key && !isSupabasePublishableKey(key)) {
    throw new Error(
      'VITE_SUPABASE_PUBLISHABLE_KEY deve conter uma chave publicável do Supabase.',
    )
  }

  return {
    plugins: [react(), tailwindcss()],
    build: {
      rolldownOptions: {
        output: {
          codeSplitting: {
            groups: [
              {
                name: 'supabase',
                test: /[/\\]node_modules[/\\]@supabase[/\\]/,
              },
            ],
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
  }
})
