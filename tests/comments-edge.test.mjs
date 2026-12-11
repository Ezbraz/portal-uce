import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  publicIngress,
  serverRpc,
} from '../supabase/functions/_shared/public-ingress.mjs'
import { receiveComment } from '../supabase/functions/receive-comment/handler.mjs'

const origin = 'http://localhost:5173'
const valid = {
  projectId: '00000000-0000-4000-8000-000000000001',
  name: ' Visitante de teste ',
  comment: ' <script>alert(1)</script> ',
}

test('interrompe a leitura lenta antes de chamar o backend', async () => {
  let cancelled = false
  const slowBody = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode('{'))
    },
    cancel() {
      cancelled = true
    },
  })
  const handle = publicIngress({
    origins: new Set([origin]),
    bodyTimeoutMs: 15,
    accept: () => assert.fail('Corpo incompleto não pode chegar ao backend'),
  })
  const response = await handle(
    new Request('http://localhost/', {
      method: 'POST',
      headers: { origin, 'content-type': 'application/json' },
      body: slowBody,
      duplex: 'half',
    }),
  )
  assert.equal(response.status, 408)
  assert.equal(cancelled, true)
  assert.deepEqual(await response.json(), { code: 'body_timeout' })
})

const request = (options = {}) =>
  new Request('http://localhost/functions/v1/receive-comment', {
    method: 'POST',
    headers: { Origin: origin, 'Content-Type': 'application/json' },
    body: JSON.stringify(valid),
    ...options,
  })

test('ingresso anônimo valida e encaminha somente os campos permitidos', async () => {
  const calls = []
  const handle = receiveComment({
    origins: new Set([origin]),
    rpc: async (...args) => {
      calls.push(args)
      return 'accepted'
    },
  })
  const response = await handle(request())
  assert.equal(response.status, 202)
  assert.equal(response.headers.get('Access-Control-Allow-Origin'), origin)
  assert.deepEqual(await response.json(), { code: 'accepted' })
  assert.deepEqual(calls, [
    [
      'ingest_public_comment',
      {
        target_project_id: valid.projectId,
        visitor_name: 'Visitante de teste',
        comment_text: '<script>alert(1)</script>',
      },
    ],
  ])
  for (const invalid of [
    { ...valid, approve: true },
    { ...valid, website: 'Bot' },
    { ...valid, name: ' ' },
    { ...valid, name: 'Uma\nlinha' },
    { ...valid, comment: '\u0000' },
    { ...valid, comment: 'a'.repeat(4001) },
    { ...valid, projectId: 'invalid' },
  ]) {
    assert.equal(
      (await handle(request({ body: JSON.stringify(invalid) }))).status,
      400,
    )
  }
  assert.equal((await handle(request({ body: '{' }))).status, 400)
  assert.equal(calls.length, 1)
})

test('limita corpo, métodos e CORS antes de consultar o banco', async () => {
  const handle = receiveComment({
    origins: new Set([origin]),
    rpc: async () => assert.fail('Expected rejection before RPC'),
  })
  const preflight = await handle(
    request({ method: 'OPTIONS', body: undefined }),
  )
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('Access-Control-Allow-Origin'), origin)
  assert.equal(
    (await handle(request({ method: 'GET', body: undefined }))).status,
    405,
  )
  assert.equal(
    (await handle(request({ headers: { Origin: 'https://example.invalid' } })))
      .status,
    403,
  )
  assert.equal(
    (
      await handle(
        request({ headers: { Origin: origin, 'Content-Type': 'text/plain' } }),
      )
    ).status,
    415,
  )
  const encoded = 'ü'.repeat(11000)
  assert.equal((await handle(request({ body: encoded }))).status, 413)
  assert.equal(
    (
      await handle(
        request({
          headers: {
            Origin: origin,
            'Content-Type': 'application/json',
            'Content-Length': '21000',
          },
        }),
      )
    ).status,
    413,
  )
})

test('traduz rejeição e falhas sem divulgar a resposta do banco', async () => {
  for (const [outcome, expected] of [
    ['rate_limited', 429],
    ['unavailable', 404],
  ]) {
    const handle = receiveComment({
      origins: new Set([origin]),
      rpc: async () => outcome,
    })
    const response = await handle(request())
    assert.equal(response.status, expected)
    if (expected === 429)
      assert.equal(response.headers.get('Retry-After'), '60')
  }
  const rpc = serverRpc({
    baseUrl: 'http://localhost:54321',
    key: 'sb_secret_test_fixture',
    fetcher: async (url, options) => {
      assert.equal(url.pathname, '/rest/v1/rpc/ingest_public_comment')
      assert.equal(options.headers.apikey, 'sb_secret_test_fixture')
      assert.equal(options.headers.Authorization, undefined)
      return new Response('Private response details', { status: 500 })
    },
  })
  const response = await receiveComment({ origins: new Set([origin]), rpc })(
    request(),
  )
  assert.equal(response.status, 503)
  assert.deepEqual(await response.json(), { code: 'temporarily_unavailable' })
})
