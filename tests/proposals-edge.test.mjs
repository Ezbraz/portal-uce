import assert from 'node:assert/strict'
import { test } from 'node:test'
import { receiveProposal } from '../supabase/functions/receive-proposal/handler.mjs'

const origin = 'http://localhost:5173'
const fields = {
  kind: 'topic_suggestion',
  title: ' Tema ',
  description: ' Descrição ',
}
const request = (body, headers = {}) =>
  new Request('http://localhost/receive-proposal', {
    method: 'POST',
    body,
    headers: { Origin: origin, 'Content-Type': 'application/json', ...headers },
  })

test('ingresso público dos dois tipos envia contatos opcionais apenas à RPC protegida', async () => {
  const calls = []
  const handle = receiveProposal({
    origins: new Set([origin]),
    rpc: async (...args) => {
      calls.push(args)
      return 'accepted'
    },
  })
  assert.equal((await handle(request(JSON.stringify(fields)))).status, 202)
  const service = {
    ...fields,
    kind: 'project_service_request',
    contactName: ' Nome privado ',
    contactEmail: ' contato@example.invalid ',
  }
  const response = await handle(request(JSON.stringify(service)))
  assert.deepEqual(await response.json(), { code: 'accepted' })
  assert.deepEqual(calls, [
    [
      'ingest_public_proposal',
      {
        proposal_type: 'topic_suggestion',
        proposal_title: 'Tema',
        proposal_description: 'Descrição',
      },
    ],
    [
      'ingest_public_proposal',
      {
        proposal_type: 'project_service_request',
        proposal_title: 'Tema',
        proposal_description: 'Descrição',
        visitor_name: 'Nome privado',
        visitor_email: 'contato@example.invalid',
      },
    ],
  ])
  for (const invalid of [
    { kind: 'admin' },
    { title: '' },
    { title: 'a'.repeat(201) },
    { description: ' ' },
    { contactName: 'a'.repeat(121) },
    { contactName: null },
    { contactEmail: 'sem-arroba' },
    { contactEmail: 'a'.repeat(255) + '@example.invalid' },
    { website: 'bot' },
    { development_stage: 'completed' },
    { moderation_status: 'approved' },
    { description: 'nul\u0000' },
  ])
    assert.equal(
      (await handle(request(JSON.stringify({ ...fields, ...invalid })))).status,
      400,
    )
  assert.equal(calls.length, 2)
})

test('aceita 12.000 caracteres Unicode em JSON literal e escapado e rejeita excesso', async () => {
  const handle = receiveProposal({
    origins: new Set([origin]),
    rpc: async (_, { proposal_description }) => {
      assert.equal([...proposal_description].length, 12000)
      return 'accepted'
    },
  })
  const atLimit = JSON.stringify({ ...fields, description: '😀'.repeat(12000) })
  assert.equal((await handle(request(atLimit))).status, 202)
  assert.equal(
    (await handle(request(atLimit.replaceAll('😀', '\\ud83d\\ude00')))).status,
    202,
  )
  assert.equal(
    (await handle(request(atLimit.replace('😀', '😀😀')))).status,
    400,
  )
  assert.equal((await handle(request('x'.repeat(160 * 1024 + 1)))).status, 413)
})

test('nega origem indevida e retorna cota e falha do backend sem detalhes privados', async () => {
  const limited = receiveProposal({
    origins: new Set([origin]),
    rpc: async () => 'rate_limited',
  })
  const denied = await limited(
    request(JSON.stringify(fields), { Origin: 'https://foreign.invalid' }),
  )
  assert.equal(denied.status, 403)
  const response = await limited(
    request(JSON.stringify(fields), { 'X-Forwarded-For': '127.0.0.1' }),
  )
  assert.equal(response.status, 429)
  assert.equal(response.headers.get('retry-after'), '60')
  const failed = receiveProposal({
    origins: new Set([origin]),
    rpc: async () => {
      throw Error('mensagem privada')
    },
  })
  const unavailable = await failed(request(JSON.stringify(fields)))
  assert.equal(unavailable.status, 503)
  assert.deepEqual(await unavailable.json(), {
    code: 'temporarily_unavailable',
  })
})
