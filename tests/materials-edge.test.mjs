import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { IngressError } from '../supabase/functions/_shared/public-ingress.mjs'
import { validMaterialContent } from '../supabase/functions/upload-project-material/file-formats.mjs'
import {
  maxMaterialBytes,
  uploadProjectMaterial,
} from '../supabase/functions/upload-project-material/handler.mjs'
import { materialServer } from '../supabase/functions/upload-project-material/server.mjs'
import { jpegFixture, pdfFixture, pngFixture } from './material-fixtures.mjs'

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const origin = 'http://localhost:5173'
const request = (
  bytes,
  mime = 'image/png',
  extension = 'png',
  overrides = {},
) =>
  new Request('http://localhost/upload-project-material', {
    method: 'POST',
    body: bytes,
    headers: {
      Origin: origin,
      Authorization: 'Bearer test.auth.jwt',
      'Content-Type': mime,
      'x-material-project': id(1),
      'x-material-version': id(2),
      'x-material-size': String(bytes.length),
      'x-material-extension': extension,
      'x-material-label': encodeURIComponent('Descrição fictícia'),
      ...overrides,
    },
  })

function fixture({ failAt, status, code } = {}) {
  const events = []
  let operations = 0
  const handle = uploadProjectMaterial({
    origins: new Set([origin]),
    identify: async (token) => {
      events.push(['auth', token])
      return token === 'test.auth.jwt' ? id(3) : null
    },
    rpc: async (name, args) => {
      events.push([name, args])
      if (name === failAt) throw new IngressError(status, code)
      return name === 'prepare_material_upload'
        ? id(++operations + 9)
        : { id: id(30 + operations), version_id: id(2) }
    },
    write: async (path, mime, bytes) => {
      events.push(['storage', path, mime, bytes.length])
    },
  })
  return { handle, events }
}

test('valida os bytes e aceita PNG e PDF com caminho reservado e substituição', async () => {
  const { handle, events } = fixture()
  assert.equal((await handle(request(pngFixture))).status, 201)
  const pdf = pdfFixture()
  const response = await handle(
    request(pdf, 'application/pdf', 'pdf', {
      'x-material-replace': id(31),
      'x-object-path': 'outro-projeto/objeto',
      'x-user-id': id(99),
    }),
  )
  assert.equal(response.status, 201)
  assert.equal((await response.json()).asset.id, id(32))
  assert.deepEqual(
    events.filter(([name]) => name === 'storage'),
    [
      ['storage', `${id(2)}/${id(10)}`, 'image/png', pngFixture.length],
      ['storage', `${id(2)}/${id(11)}`, 'application/pdf', pdf.length],
    ],
  )
  assert.equal(events[5][1].actor, id(3))
  assert.equal(events[5][1].replacement_id, id(31))
})

test('permite exatamente 5.242.880 bytes e recusa excesso declarado ou recebido', async () => {
  const { handle, events } = fixture()
  for (const size of [maxMaterialBytes - 1, maxMaterialBytes]) {
    const pdf = pdfFixture(size)
    assert.equal(pdf.length, size)
    assert.equal(
      (await handle(request(pdf, 'application/pdf', 'pdf'))).status,
      201,
    )
  }
  const oversized = pdfFixture(maxMaterialBytes + 1)
  assert.equal(
    (await handle(request(oversized, 'application/pdf', 'pdf'))).status,
    413,
  )
  assert.equal(
    (
      await handle(
        request(oversized, 'application/pdf', 'pdf', {
          'x-material-size': String(maxMaterialBytes),
        }),
      )
    ).status,
    413,
  )
  assert.equal(events.filter(([name]) => name === 'storage').length, 2)
})

test('recusa MIME falso, extensões proibidas, arquivos vazios e estruturas truncadas', async () => {
  const { handle, events } = fixture()
  for (const bad of [
    request(pdfFixture()),
    request(pngFixture.subarray(0, -1)),
    request(pngFixture, 'image/png', 'svg'),
    request(Buffer.alloc(0)),
    request(Buffer.from('%PDF-1.4\n%%EOF\n'), 'application/pdf', 'pdf'),
    request(Buffer.from('<svg></svg>'), 'image/svg+xml', 'svg'),
    request(Buffer.from([0xff, 0xd8, 0xff, 0xd9]), 'image/jpeg', 'jpg'),
  ])
    assert.ok([400, 415].includes((await handle(bad)).status))
  assert.equal(
    events.some(([name]) => name === 'storage'),
    false,
  )
  const webp = await readFile(
    new URL('../public/images/extensao-colaborativa.webp', import.meta.url),
  )
  assert.ok(await validMaterialContent(webp, 'image/webp'))
  assert.ok(await validMaterialContent(jpegFixture, 'image/jpeg'))
  assert.equal(
    await validMaterialContent(webp.subarray(0, -1), 'image/webp'),
    false,
  )
})

test('rejeita sessão inválida e autorização antes da gravação e preserva bytes para reconciliar falha posterior', async () => {
  const { handle, events } = fixture()
  assert.equal(
    (
      await handle(
        request(pngFixture, 'image/png', 'png', { Authorization: '' }),
      )
    ).status,
    401,
  )
  assert.equal(
    (
      await handle(
        request(pngFixture, 'image/png', 'png', {
          Authorization: 'Bearer fake.auth.jwt',
        }),
      )
    ).status,
    401,
  )
  assert.equal(
    (
      await handle(
        request(pngFixture, 'image/png', 'png', {
          Origin: 'https://foreign.invalid',
        }),
      )
    ).status,
    403,
  )
  assert.deepEqual(
    events.map(([name]) => name),
    ['auth'],
  )
  for (const [failAt, status, code] of [
    ['prepare_material_upload', 403, 'edit_forbidden'],
    ['prepare_material_upload', 409, 'version_or_object_changed'],
    ['prepare_material_upload', 429, 'upload_limit'],
    ['complete_material_upload', 403, 'edit_forbidden'],
    ['complete_material_upload', 503, 'result_unconfirmed'],
  ]) {
    const rejected = fixture({ failAt, status, code })
    assert.equal((await rejected.handle(request(pngFixture))).status, status)
    assert.equal(
      rejected.events.filter(([name]) => name === 'storage').length,
      failAt.startsWith('complete') ? 1 : 0,
    )
  }
})

test('backend consulta Auth e grava com credencial de servidor e sem sobrescrita', async () => {
  const env = new Map([
    ['SUPABASE_URL', 'http://127.0.0.1:54321'],
    [
      'SUPABASE_PUBLISHABLE_KEYS',
      JSON.stringify({ default: 'sb_publishable_fixture' }),
    ],
    ['SUPABASE_SECRET_KEYS', JSON.stringify({ default: 'sb_secret_fixture' })],
  ])
  const server = materialServer(env, async (url, init) => {
    assert.equal(init.redirect, 'error')
    if (url.pathname === '/auth/v1/user') {
      assert.equal(init.headers.Authorization, 'Bearer verified.by.auth')
      assert.equal(init.headers.apikey, 'sb_publishable_fixture')
      return Response.json({
        id: id(3),
        aud: 'authenticated',
        is_anonymous: false,
      })
    }
    assert.equal(
      url.pathname,
      `/storage/v1/object/uce-project-materials/${id(2)}/${id(10)}`,
    )
    assert.equal(init.headers.apikey, 'sb_secret_fixture')
    assert.equal(init.headers['x-upsert'], 'false')
    assert.equal(init.headers['Content-Type'], 'image/png')
    return Response.json({ ok: true })
  })
  assert.equal(await server.identify('verified.by.auth'), id(3))
  await server.write(`${id(2)}/${id(10)}`, 'image/png', pngFixture)
})
