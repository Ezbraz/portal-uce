import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { test } from 'node:test'
import { setTimeout as wait } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'

function localOnly(value) {
  const url = new URL(value)
  assert.ok(
    url.protocol === 'http:' &&
      ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname),
    'A suíte aceita somente serviços HTTP na interface local.',
  )
  assert.ok(
    !url.username && !url.password,
    'Use as variáveis de teste para credenciais.',
  )
  return url.origin
}

function assertSuccess(response) {
  assert.equal(response.error, null, response.error?.message)
  return response.data
}

async function receiveLink(mailpit, email, pathname, app) {
  const search = new URL('/api/v1/search', mailpit)
  search.searchParams.set('query', `to:${email}`)
  for (let attempt = 0; attempt < 30; attempt++) {
    const response = await fetch(search, {
      redirect: 'error',
      signal: AbortSignal.timeout(2000),
    })
    assert.ok(response.ok, 'Falha ao consultar a caixa de teste.')
    const { messages } = await response.json()
    for (const { ID } of messages ?? []) {
      const detail = await fetch(
        new URL(`/api/v1/message/${encodeURIComponent(ID)}`, mailpit),
        {
          redirect: 'error',
          signal: AbortSignal.timeout(2000),
        },
      )
      assert.ok(detail.ok)
      const { HTML } = await detail.json()
      const candidates = (HTML ?? '').matchAll(/href="([^"]+)"/g)
      for (const [, href] of candidates) {
        const url = new URL(href.replaceAll('&amp;', '&'), app)
        const token = url.searchParams.get('token_hash')
        if (url.origin === app && url.pathname === pathname && token)
          return token
      }
    }
    await wait(500)
  }
  assert.fail(`O Mailpit local não recebeu o link para ${pathname}.`)
}

test(
  'Supabase local: cadastro, sessão, RLS administrativa e recuperação',
  {
    skip:
      process.env.UCE_TEST_ENABLE !== '1' &&
      'Habilitação explícita e stack local necessárias.',
    timeout: 90_000,
  },
  async (t) => {
    const api = localOnly(
      process.env.UCE_TEST_API_URL ?? 'http://127.0.0.1:54321',
    )
    const mailpit = localOnly(
      process.env.UCE_TEST_MAILPIT_URL ?? 'http://127.0.0.1:54324',
    )
    const app = localOnly(
      process.env.UCE_TEST_APP_URL ?? 'http://localhost:5173',
    )
    const key = process.env.UCE_TEST_PUBLISHABLE_KEY
    const adminEmail = process.env.UCE_TEST_ADMIN_EMAIL
    const adminPassword = process.env.UCE_TEST_ADMIN_PASSWORD
    assert.ok(
      key && adminEmail && adminPassword,
      'Configure a chave publicável e o administrador da base local.',
    )
    assert.match(
      key,
      /^sb_publishable_/,
      'A suíte usa o mesmo tipo de chave do navegador.',
    )

    function client(extra = {}) {
      return createClient(api, key, {
        auth: {
          detectSessionInUrl: false,
          autoRefreshToken: false,
          persistSession: false,
          ...extra,
        },
        global: {
          fetch: (input, init) => fetch(input, { ...init, redirect: 'error' }),
        },
      })
    }

    const email = `uce-${randomUUID()}@example.com`
    const password = `Teste-${randomUUID()}`
    const newPassword = `Nova-${randomUUID()}`
    const memory = new Map()
    const persistent = {
      persistSession: true,
      storageKey: 'uce-test-session',
      storage: {
        getItem: (key) => memory.get(key) ?? null,
        setItem: (key, value) => memory.set(key, value),
        removeItem: (key) => memory.delete(key),
      },
    }
    const student = client(persistent)
    const admin = client()
    assertSuccess(
      await admin.auth.signInWithPassword({
        email: adminEmail,
        password: adminPassword,
      }),
    )
    let userId

    await t.test(
      'cadastro sem sessão e link de confirmação de uso único',
      async () => {
        const data = assertSuccess(
          await student.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${app}/confirmar-email`,
              data: {
                display_name: 'Estudante de teste local',
                role: 'admin',
                status: 'approved',
              },
            },
          }),
        )
        assert.equal(data.session, null)
        assert.ok(
          (await student.auth.signInWithPassword({ email, password })).error,
        )
        const token = await receiveLink(mailpit, email, '/confirmar-email', app)
        const verified = assertSuccess(
          await student.auth.verifyOtp({ token_hash: token, type: 'email' }),
        )
        assert.ok(verified.user.email_confirmed_at)
        userId = verified.user.id
        assert.ok(
          (await client().auth.verifyOtp({ token_hash: token, type: 'email' }))
            .error,
        )
      },
    )

    await t.test(
      'perfil pendente, dados acadêmicos privados e elevação negada',
      async () => {
        const profile = assertSuccess(
          await student
            .from('profiles')
            .select('role, status')
            .eq('id', userId)
            .single(),
        )
        assert.deepEqual(profile, { role: 'student', status: 'pending' })
        assertSuccess(
          await student.from('profile_academic_data').insert({
            profile_id: userId,
            enrollment_number: 'LOCAL-TESTE',
            academic_program: 'Curso de teste',
          }),
        )
        const own = assertSuccess(
          await student
            .from('profile_academic_data')
            .select('enrollment_number')
            .eq('profile_id', userId)
            .single(),
        )
        assert.equal(own.enrollment_number, 'LOCAL-TESTE')
        assert.ok(
          (
            await client()
              .from('profile_academic_data')
              .select('enrollment_number')
          ).error,
        )
        assert.ok(
          (
            await student
              .from('profiles')
              .update({ role: 'admin' })
              .eq('id', userId)
          ).error,
        )
        assert.ok(
          (
            await student.rpc('set_account_access', {
              target_profile_id: userId,
              new_role: 'admin',
              new_status: 'approved',
            })
          ).error,
        )
      },
    )

    await t.test(
      'aprovação, desativação e reativação por administrador',
      async () => {
        const access = (new_status) =>
          admin.rpc('set_account_access', {
            target_profile_id: userId,
            new_role: 'student',
            new_status,
          })
        const readStatus = () =>
          student
            .from('profiles')
            .select('status')
            .eq('id', userId)
            .maybeSingle()
        assertSuccess(await access('approved'))
        assert.deepEqual(assertSuccess(await readStatus()), {
          status: 'approved',
        })
        assertSuccess(await access('disabled'))
        assert.equal(assertSuccess(await readStatus()), null)
        assert.equal(
          assertSuccess(
            await student
              .from('profile_academic_data')
              .select('profile_id')
              .eq('profile_id', userId)
              .maybeSingle(),
          ),
          null,
        )
        assertSuccess(await access('approved'))
        assert.deepEqual(assertSuccess(await readStatus()), {
          status: 'approved',
        })
      },
    )

    await t.test(
      'persistência, logout e rejeição de refresh inválido',
      async () => {
        const restored = client(persistent)
        assert.equal(
          assertSuccess(await restored.auth.getSession()).session.user.id,
          userId,
        )
        assertSuccess(await restored.auth.signOut({ scope: 'local' }))
        assert.equal(
          assertSuccess(await client(persistent).auth.getSession()).session,
          null,
        )
        assert.ok(
          (
            await client().auth.refreshSession({
              refresh_token: 'not-a-valid-local-refresh-token',
            })
          ).error,
        )
        assertSuccess(
          await student.auth.signInWithPassword({ email, password }),
        )
        assertSuccess(await student.auth.signOut({ scope: 'local' }))
      },
    )

    await t.test(
      'recuperação por e-mail e login com a nova senha',
      async () => {
        assertSuccess(
          await student.auth.resetPasswordForEmail(email, {
            redirectTo: `${app}/redefinir-senha`,
          }),
        )
        const token = await receiveLink(mailpit, email, '/redefinir-senha', app)
        const recoveryEvents = []
        const {
          data: { subscription },
        } = student.auth.onAuthStateChange((event) => {
          recoveryEvents.push(event)
        })
        try {
          assertSuccess(
            await student.auth.verifyOtp({
              token_hash: token,
              type: 'recovery',
            }),
          )
          assert.ok(recoveryEvents.includes('PASSWORD_RECOVERY'))
          assertSuccess(
            await student.auth.updateUser({ password: newPassword }),
          )
          assertSuccess(await student.auth.signOut({ scope: 'local' }))
          assert.ok(
            (await student.auth.signInWithPassword({ email, password })).error,
          )
          assertSuccess(
            await student.auth.signInWithPassword({
              email,
              password: newPassword,
            }),
          )
          assertSuccess(await student.auth.signOut({ scope: 'local' }))
        } finally {
          subscription.unsubscribe()
        }
      },
    )
    assertSuccess(await admin.auth.signOut({ scope: 'local' }))
  },
)
