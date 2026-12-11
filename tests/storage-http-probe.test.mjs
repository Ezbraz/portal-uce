import assert from 'node:assert/strict'
import { test } from 'node:test'
import { probeStorage } from './storage-http-probe.mjs'

test('sondagem distingue download e metadados por papel e omite dados privados', async () => {
  const calls = []
  const path =
    '10000000-0000-4000-8000-000000000001/10000000-0000-4000-8000-000000000002'
  const userId = '10000000-0000-4000-8000-000000000003'
  const claim = Buffer.from(
    JSON.stringify({ sub: userId, role: 'authenticated' }),
  ).toString('base64url')
  const token = `fixture.${claim}.token`
  const config = {
    origin: 'https://fixture.example.invalid',
    path,
    publicKey: 'sb_publishable_probe_fixture',
    sessions: { STUDENT: token, OUTSIDER: 'fixture.invalid.token' },
    serverHeaders: { apikey: 'sb_secret_probe_fixture' },
  }
  const report = await probeStorage(config, async (url, options) => {
    calls.push({ url, options })
    if (url.pathname === '/auth/v1/user')
      return options.headers.Authorization === `Bearer ${token}`
        ? Response.json({ id: userId, email: 'omitido@example.invalid' })
        : Response.json({ message: 'detalhe omitido' }, { status: 401 })
    if (url.pathname === '/rest/v1/project_assets')
      return Response.json([{ id: 'associação omitida' }])
    if (url.pathname.startsWith('/storage/v1/object/info/'))
      return Response.json({ metadata: 'metadados omitidos' })
    if (options.headers.apikey === config.serverHeaders.apikey)
      return new Response(Uint8Array.of(1, 2, 3), {
        headers: { 'Content-Type': 'image/png' },
      })
    return Response.json(
      {
        statusCode: '404',
        code: 'NoSuchKey',
        message: 'detalhe omitido',
      },
      { status: 400 },
    )
  })
  assert.deepEqual(report[0], {
    role: 'STUDENT',
    sdkRoute: { http: 400, code: 'NoSuchKey', storageStatus: 404 },
    authenticatedRoute: { http: 400, code: 'NoSuchKey', storageStatus: 404 },
    infoRoute: { http: 200 },
    session: {
      authHttp: 200,
      authUserConfirmed: true,
      subjectMatchesAuthUser: true,
      tokenRoleAuthenticated: true,
      assetHttp: 200,
      assetVisible: true,
    },
  })
  assert.deepEqual(report[1].session, {
    authHttp: 401,
    authUserConfirmed: false,
    subjectMatchesAuthUser: false,
    tokenRoleAuthenticated: false,
  })
  assert.deepEqual(report.at(-1).sdkRoute, {
    http: 200,
    mime: 'image/png',
    bytes: 3,
  })
  assert.equal(
    calls[0].url.pathname,
    `/storage/v1/object/uce-project-materials/${path}`,
  )
  assert.equal(
    calls[1].url.pathname,
    `/storage/v1/object/authenticated/uce-project-materials/${path}`,
  )
  assert.equal(
    calls[2].url.pathname,
    `/storage/v1/object/info/uce-project-materials/${path}`,
  )
  assert.ok(
    calls.every(
      ({ options }) => options.method === 'GET' && options.redirect === 'error',
    ),
  )
  assert.ok(
    calls
      .slice(0, 5)
      .every(
        ({ options }) => options.headers.Authorization === `Bearer ${token}`,
      ),
  )
  assert.equal(calls[4].url.searchParams.get('storage_path'), `eq.${path}`)
  assert.equal(calls[4].url.searchParams.get('select'), 'id')
  assert.equal(calls[5].url.pathname, calls[0].url.pathname)
  assert.ok(
    calls.some(
      ({ options }) =>
        options.headers.apikey === config.publicKey &&
        !options.headers.Authorization,
    ),
  )
  const output = JSON.stringify(report)
  for (const value of [
    'detalhe omitido',
    'omitido@example.invalid',
    userId,
    token,
    'associação omitida',
    'metadados omitidos',
  ])
    assert.ok(!output.includes(value))
})
