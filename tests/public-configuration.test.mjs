import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  isSupabasePublicUrl,
  isSupabasePublishableKey,
} from '../src/services/supabase-config.ts'

test('configuração do navegador aceita somente chaves no formato publicável e origens seguras', () => {
  assert.ok(isSupabasePublishableKey('sb_publishable_fixture'))
  assert.equal(isSupabasePublishableKey('sb_secret_fixture'), false)
  assert.equal(isSupabasePublishableKey('header.payload.signature'), false)
  for (const url of [
    'https://fixture.example.invalid',
    'http://localhost:54321',
    'http://127.0.0.1:54321',
    'http://[::1]:54321',
  ])
    assert.ok(isSupabasePublicUrl(url))
  for (const url of [
    'https://fixture.example.invalid/rest/v1',
    'http://fixture.example.invalid',
    'https://user:fixture@example.invalid',
    'https://fixture.example.invalid?key=fixture',
    'https://fixture.example.invalid/#token',
    'file:///etc/fixture',
  ])
    assert.equal(isSupabasePublicUrl(url), false)
})
