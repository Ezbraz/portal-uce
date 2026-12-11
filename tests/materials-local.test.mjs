import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createClient } from '@supabase/supabase-js'
import { pdfFixture, pngFixture } from './material-fixtures.mjs'

test(
  'Supabase local: Auth, Edge Function, PostgREST e Storage de materiais',
  {
    skip:
      process.env.UCE_TEST_MATERIAL_ENABLE !== '1' &&
      'Stack descartável, função servida e fixtures explícitas necessárias.',
    timeout: 90_000,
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
    const project = process.env.UCE_TEST_MATERIAL_PROJECT_ID ?? ''
    assert.match(project, /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i)
    const bucket = 'uce-project-materials'
    function client() {
      return createClient(url.origin, key, {
        auth: {
          detectSessionInUrl: false,
          autoRefreshToken: false,
          persistSession: false,
        },
        global: {
          fetch: (input, init) => fetch(input, { ...init, redirect: 'error' }),
        },
      })
    }
    async function login(role) {
      const current = client()
      const email = process.env[`UCE_TEST_${role}_EMAIL`]
      const password = process.env[`UCE_TEST_${role}_PASSWORD`]
      assert.ok(email && password, `Configure a conta local ${role}.`)
      const { error } = await current.auth.signInWithPassword({
        email,
        password,
      })
      assert.equal(error?.code ?? null, null)
      return current
    }
    const [student, teacher] = await Promise.all([
      login('STUDENT'),
      login('TEACHER'),
    ])
    const visitor = client()
    const { data: row, error: projectError } = await student
      .from('projects')
      .select('working_version_id')
      .eq('id', project)
      .single()
    assert.equal(projectError?.code ?? null, null)
    assert.ok(row.working_version_id)
    const version = row.working_version_id
    const invoke = (session, bytes, label, mime, extension, replacement) =>
      session.functions.invoke('upload-project-material', {
        body: new Blob([bytes], { type: mime }),
        headers: {
          'Content-Type': mime,
          'x-material-project': project,
          'x-material-version': version,
          'x-material-size': String(bytes.length),
          'x-material-label': encodeURIComponent(label),
          'x-material-extension': extension,
          ...(replacement ? { 'x-material-replace': replacement } : {}),
        },
      })
    const anonymous = await invoke(
      visitor,
      pngFixture,
      'Anônimo',
      'image/png',
      'png',
    )
    assert.equal(anonymous.error?.context?.status, 401)
    const noEdit = await invoke(
      teacher,
      pngFixture,
      'Orientador',
      'image/png',
      'png',
    )
    assert.equal(noEdit.error?.context?.status, 403)
    const tooLarge = await invoke(
      student,
      pdfFixture(5242881),
      'Acima do limite',
      'application/pdf',
      'pdf',
    )
    assert.equal(tooLarge.error?.context?.status, 413)
    const first = await invoke(
      student,
      pngFixture,
      'Teste autorizado',
      'image/png',
      'png',
    )
    assert.equal(first.error?.message ?? null, null)
    const image = first.data.asset
    const imageInfo = await student.storage
      .from(bucket)
      .info(image.storage_path)
    assert.equal(imageInfo.error?.message ?? null, null)
    const privateImage = await student.storage
      .from(bucket)
      .download(image.storage_path)
    assert.equal(privateImage.error?.message ?? null, null)
    assert.equal(privateImage.data.size, pngFixture.length)
    const second = await invoke(
      student,
      pdfFixture(5242880),
      'Substituição de teste',
      'application/pdf',
      'pdf',
      image.id,
    )
    assert.equal(second.error?.message ?? null, null)
    const pdf = second.data.asset
    assert.notEqual(image.storage_path, pdf.storage_path)
    const pending = await visitor.storage
      .from(bucket)
      .download(pdf.storage_path)
    assert.ok(pending.error)
    const pendingInfo = await visitor.storage
      .from(bucket)
      .info(pdf.storage_path)
    assert.ok(pendingInfo.error)
    const privateInfo = await teacher.storage
      .from(bucket)
      .info(pdf.storage_path)
    assert.equal(privateInfo.error?.message ?? null, null)
    const privateDownload = await teacher.storage
      .from(bucket)
      .download(pdf.storage_path)
    assert.equal(privateDownload.error?.message ?? null, null)
    assert.equal(privateDownload.data.size, 5242880)
    const replaced = await student
      .from('project_assets')
      .select('id')
      .eq('id', image.id)
    assert.equal(replaced.error?.code ?? null, null)
    assert.deepEqual(replaced.data, [])
  },
)
