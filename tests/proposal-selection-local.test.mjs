import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClient } from '@supabase/supabase-js'

test(
  'Supabase local: apenas uma seleção concorrente vincula a proposta',
  {
    skip:
      process.env.UCE_TEST_SELECTION_ENABLE !== '1' &&
      'Stack descartável e fixtures explícitas necessárias.',
    timeout: 45_000,
  },
  async () => {
    const url = new URL(
      process.env.UCE_TEST_API_URL ?? 'http://127.0.0.1:54321',
    )
    assert.ok(
      url.protocol === 'http:' &&
        ['127.0.0.1', '[::1]'].includes(url.hostname) &&
        !url.username &&
        !url.password,
    )
    const key = process.env.UCE_TEST_PUBLISHABLE_KEY ?? ''
    assert.match(key, /^sb_publishable_/)
    const {
      UCE_TEST_SELECTION_PROPOSAL_ID: proposal,
      UCE_TEST_SELECTION_TEACHER_PROJECT_ID: teacherProject,
      UCE_TEST_SELECTION_ADMIN_PROJECT_ID: adminProject,
    } = process.env
    for (const id of [proposal, teacherProject, adminProject])
      assert.match(id ?? '', /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)
    assert.notEqual(teacherProject, adminProject)

    function check(response) {
      assert.equal(response.error?.code ?? null, null)
      return response.data
    }

    async function login(role) {
      const email = process.env[`UCE_TEST_${role}_EMAIL`]
      const password = process.env[`UCE_TEST_${role}_PASSWORD`]
      assert.ok(email && password, `Configure a conta de teste ${role}.`)
      const client = createClient(url.origin, key, {
        auth: {
          detectSessionInUrl: false,
          autoRefreshToken: false,
          persistSession: false,
        },
        global: {
          fetch: (input, init) => fetch(input, { ...init, redirect: 'error' }),
        },
      })
      const { user } = check(
        await client.auth.signInWithPassword({ email, password }),
      )
      return { client, id: user.id }
    }

    const [teacher, admin] = await Promise.all([
      login('TEACHER'),
      login('ADMIN'),
    ])
    const [available, owned, target] = await Promise.all([
      admin.client
        .from('approved_proposals')
        .select('development_stage')
        .eq('id', proposal)
        .single(),
      teacher.client
        .from('projects')
        .select('responsible_professor_id')
        .eq('id', teacherProject)
        .single(),
      admin.client
        .from('projects')
        .select('id')
        .eq('id', adminProject)
        .single(),
    ])
    assert.equal(check(available).development_stage, 'available')
    assert.equal(check(owned).responsible_professor_id, teacher.id)
    assert.equal(check(target).id, adminProject)
    const attempts = [
      { ...teacher, project: teacherProject },
      { ...admin, project: adminProject },
    ]
    const results = await Promise.all(
      attempts.map(({ client, project }) =>
        client.rpc('select_proposal', {
          target_proposal_id: proposal,
          target_project_id: project,
        }),
      ),
    )
    const winners = attempts.filter((_, index) => !results[index].error)
    assert.equal(winners.length, 1)
    assert.equal(
      results.find((response) => response.error)?.error.code,
      '23514',
    )

    const link = check(
      await admin.client
        .from('proposal_projects')
        .select('project_id, selected_by')
        .eq('proposal_id', proposal)
        .single(),
    )
    assert.deepEqual(link, {
      project_id: winners[0].project,
      selected_by: winners[0].id,
    })
    const current = check(
      await admin.client
        .from('approved_proposals')
        .select('development_stage')
        .eq('id', proposal)
        .single(),
    )
    assert.equal(current.development_stage, 'under_evaluation')
  },
)
