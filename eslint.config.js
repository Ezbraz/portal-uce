import js from '@eslint/js'
import prettier from 'eslint-config-prettier/flat'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'
import { defineConfig, globalIgnores } from 'eslint/config'
import globals from 'globals'
import tseslint from 'typescript-eslint'

export default defineConfig([
  globalIgnores(['dist', 'dist-ssr', 'coverage', '.idea', '.vercel']),
  {
    files: ['**/*.{js,mjs,ts,tsx}'],
    extends: [js.configs.recommended, tseslint.configs.recommended],
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat.recommended, reactRefresh.configs.vite],
    languageOptions: {
      globals: globals.browser,
    },
  },
  {
    files: ['vite.config.ts', 'eslint.config.js', 'tests/**/*.mjs'],
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ['supabase/functions/**/*.mjs'],
    languageOptions: { globals: { ...globals.node, Deno: 'readonly' } },
  },
  {
    files: ['tests/auth-browser.test.mjs'],
    languageOptions: { globals: { localStorage: 'readonly' } },
  },
  {
    files: ['tests/catalog-browser.test.mjs'],
    languageOptions: {
      globals: { document: 'readonly', innerWidth: 'readonly' },
    },
  },
  {
    files: ['tests/ui-audit.mjs'],
    languageOptions: { globals: { document: 'readonly' } },
  },
  prettier,
])
