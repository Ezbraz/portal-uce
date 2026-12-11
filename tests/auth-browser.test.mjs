import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { createServer as createHttpServer } from 'node:http'
import { test } from 'node:test'
import { chromium } from 'playwright-core'

async function startDouble() {
  const ids = { admin: randomUUID(), student: randomUUID() }
  const accounts = {
    admin: {
      email: 'admin@example.invalid',
      password: 'Admin-teste-000',
      name: 'Admin de teste',
      role: 'admin',
      status: 'approved',
      confirmed: true,
    },
    student: {
      email: 'student@example.invalid',
      password: 'Estudante-teste-000',
      name: '',
      role: 'student',
      status: 'pending',
      confirmed: false,
    },
  }
  const academic = new Map()
  const tokens = new Map()
  let restoreFailure = false
  let registeredMetadata

  function user(key) {
    const account = accounts[key]
    return {
      id: ids[key],
      aud: 'authenticated',
      role: 'authenticated',
      email: account.email,
      email_confirmed_at: account.confirmed
        ? '2026-01-01T00:00:00.000Z'
        : undefined,
      app_metadata: {},
      user_metadata: { display_name: account.name },
      created_at: '2026-01-01T00:00:00.000Z',
    }
  }

  function session(key) {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const encode = (part) =>
      Buffer.from(JSON.stringify(part)).toString('base64url')
    const access_token = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: ids[key], exp, session_id: randomUUID() })}.AAA`
    tokens.set(access_token, key)
    return {
      access_token,
      refresh_token: randomUUID(),
      token_type: 'bearer',
      expires_in: 3600,
      expires_at: exp,
      user: user(key),
    }
  }

  const server = createHttpServer(async (request, response) => {
    const bearer = request.headers.authorization?.replace(/^Bearer /, '')
    const actor = tokens.get(bearer)
    const actorIsAdmin =
      actor === 'admin' && accounts.admin.status === 'approved'
    const { pathname, searchParams } = new URL(request.url, 'http://127.0.0.1')
    const origin = request.headers.origin
    if (origin && new URL(origin).hostname === '127.0.0.1')
      response.setHeader('Access-Control-Allow-Origin', origin)
    response.setHeader(
      'Access-Control-Allow-Headers',
      request.headers['access-control-request-headers'] ??
        'authorization, apikey, content-type',
    )
    response.setHeader(
      'Access-Control-Allow-Methods',
      'GET, POST, PUT, PATCH, OPTIONS',
    )
    response.setHeader('Access-Control-Expose-Headers', 'Content-Range')
    const send = (status, data) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(data === undefined ? undefined : JSON.stringify(data))
    }
    const denied = () =>
      send(403, { code: '42501', message: 'Denied in test fixture' })
    if (request.method === 'OPTIONS') return send(204)
    const chunks = []
    for await (const chunk of request) chunks.push(chunk)
    const body = chunks.length
      ? JSON.parse(Buffer.concat(chunks).toString())
      : {}

    if (pathname === '/auth/v1/signup') {
      registeredMetadata = body.data
      accounts.student.email = body.email
      accounts.student.name = body.data.display_name
      accounts.student.password = body.password
      return send(200, { user: user('student') })
    }
    if (pathname === '/auth/v1/verify') {
      if (body.token_hash === 'confirmacao' && body.type === 'email')
        accounts.student.confirmed = true
      else if (!(body.token_hash === 'recuperacao' && body.type === 'recovery'))
        return send(403, { code: 'otp_expired', msg: 'Invalid test OTP' })
      return send(200, session('student'))
    }
    if (pathname === '/auth/v1/token') {
      const account = Object.entries(accounts).find(
        ([, value]) =>
          value.email === body.email && value.password === body.password,
      )
      if (searchParams.get('grant_type') === 'refresh_token')
        return send(400, {
          code: 'refresh_token_not_found',
          msg: 'Test refresh token expired',
        })
      if (!account)
        return send(400, {
          code: 'invalid_credentials',
          msg: 'Invalid test credentials',
        })
      if (!account[1].confirmed)
        return send(400, {
          code: 'email_not_confirmed',
          msg: 'Test email unconfirmed',
        })
      return send(200, session(account[0]))
    }
    if (pathname === '/auth/v1/user') {
      if (!actor) return denied()
      if (request.method === 'PUT') accounts[actor].password = body.password
      return send(200, { user: user(actor) })
    }
    if (pathname === '/auth/v1/recover') return send(200, {})
    if (pathname === '/auth/v1/logout') {
      tokens.delete(bearer)
      return send(204)
    }

    if (pathname === '/rest/v1/rpc/set_account_access') {
      if (!actorIsAdmin || ids[actor] === body.target_profile_id)
        return denied()
      const target = Object.keys(ids).find(
        (key) => ids[key] === body.target_profile_id,
      )
      accounts[target].status = body.new_status
      accounts[target].role = body.new_role
      return send(200, null)
    }
    if (pathname === '/rest/v1/profiles') {
      if (restoreFailure && actor === 'student')
        return send(503, { message: 'Network condition in test' })
      if (!actor) return denied()
      if (
        request.method === 'PATCH' &&
        Object.keys(body).some((key) => key !== 'display_name')
      )
        return denied()
      const targetId = searchParams.get('id')?.slice(3)
      const rows = Object.entries(accounts)
        .filter(
          ([key, value]) =>
            (!targetId || ids[key] === targetId) &&
            (actorIsAdmin || (actor === key && value.status !== 'disabled')),
        )
        .filter(
          ([, value]) =>
            (!searchParams.has('role') ||
              searchParams.get('role') === `eq.${value.role}`) &&
            (!searchParams.has('status') ||
              searchParams.get('status') === `eq.${value.status}`),
        )
        .map(([key, account]) => ({
          id: ids[key],
          display_name: account.name,
          role: account.role,
          status: account.status,
          profile_academic_data: academic.get(ids[key]) ?? null,
        }))
      response.setHeader(
        'Content-Range',
        rows.length ? `0-${rows.length - 1}/${rows.length}` : '*/0',
      )
      return send(
        200,
        request.headers.accept?.includes('vnd.pgrst.object') ? rows[0] : rows,
      )
    }
    if (pathname === '/rest/v1/profile_academic_data') {
      const id = ids[actor]
      if (!id || accounts[actor].status === 'disabled') return denied()
      const record = academic.get(id)
      if (request.method === 'POST') {
        if (id !== body.profile_id) return denied()
        academic.set(id, body)
        return send(201)
      }
      if (request.method === 'PATCH' && record)
        academic.set(id, { ...record, ...body })
      return send(200, record ? [academic.get(id)] : [])
    }
    return send(404, { message: 'Unrecognized fixture endpoint' })
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return {
    server,
    url: `http://127.0.0.1:${server.address().port}`,
    accounts,
    academic,
    ids,
    metadata: () => registeredMetadata,
    failProfile: (value) => {
      restoreFailure = value
    },
  }
}

test(
  'navegador isolado: cadastro, autorização, sessão e recuperação',
  {
    skip:
      !process.env.UCE_TEST_CHROME_PATH &&
      'Informe o executável do Chromium para rodar a suíte.',
    timeout: 90_000,
  },
  async (t) => {
    const mock = await startDouble()
    t.after(
      () =>
        new Promise((resolve) => {
          mock.server.close(resolve)
          mock.server.closeAllConnections()
        }),
    )

    // Existing local or hosted values never reach the browser used by this suite.
    process.env.VITE_SUPABASE_URL = mock.url
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY =
      'sb_publishable_portal_uce_browser_fixture'
    const { createServer } = await import('vite')
    const app = await createServer({
      mode: 'test',
      server: { host: '127.0.0.1', port: 0 },
    })
    await app.listen()
    t.after(() => app.close())

    const browser = await chromium.launch({
      executablePath: process.env.UCE_TEST_CHROME_PATH,
      headless: true,
    })
    t.after(() => browser.close())
    const origin = `http://127.0.0.1:${app.httpServer.address().port}`
    const student = await browser.newPage()
    const administrator = await browser.newPage()
    const pageErrors = []
    for (const page of [student, administrator]) {
      page.on('pageerror', (error) => pageErrors.push(error.message))
      await page.route('**/*', (route) => {
        const requestOrigin = new URL(route.request().url()).origin
        return [origin, mock.url].includes(requestOrigin)
          ? route.continue()
          : route.abort()
      })
    }
    async function login(page, key) {
      await page.goto(`${origin}/entrar`)
      await page.getByLabel('E-mail').fill(mock.accounts[key].email)
      await page
        .getByLabel('Senha', { exact: true })
        .fill(mock.accounts[key].password)
      await page.getByRole('button', { name: 'Entrar', exact: true }).click()
    }
    async function updateStatus(status, button) {
      await administrator.goto(`${origin}/admin/usuarios`)
      await administrator
        .getByText('Estudante fictício', { exact: false })
        .first()
        .click()
      await administrator.getByLabel('Nova situação').selectOption(status)
      await administrator.getByRole('button', { name: button }).click()
      await administrator
        .getByText('Acesso atualizado para Estudante fictício.')
        .waitFor()
    }

    await student.goto(`${origin}/cadastro`)
    await student.getByLabel('Nome completo').fill('Estudante fictício')
    await student.getByLabel('E-mail').fill(mock.accounts.student.email)
    await student.getByLabel('Matrícula').fill('M-TESTE')
    await student.getByLabel('Curso').fill('Curso de teste')
    await student
      .getByLabel('Senha', { exact: true })
      .fill(mock.accounts.student.password)
    await student
      .getByLabel('Confirme a senha')
      .fill(mock.accounts.student.password)
    await student
      .getByRole('button', { name: 'Criar conta', exact: true })
      .click()
    await student
      .getByText('Se o cadastro puder ser concluído', { exact: false })
      .waitFor()
    assert.deepEqual(mock.metadata(), { display_name: 'Estudante fictício' })

    await student.goto(
      `${origin}/confirmar-email?token_hash=confirmacao&type=email`,
    )
    await student.waitForURL('**/aguardando-aprovacao')
    await student.getByLabel('Matrícula').fill('M-TESTE')
    await student.getByLabel('Curso').fill('Curso de teste')
    await student
      .getByRole('button', { name: 'Salvar dados acadêmicos' })
      .click()
    await student.getByText('Dados acadêmicos salvos.').waitFor()
    assert.equal(
      mock.academic.get(mock.ids.student).enrollment_number,
      'M-TESTE',
    )
    await student.goto(`${origin}/admin/usuarios`)
    await student.waitForURL('**/aguardando-aprovacao')

    await login(administrator, 'admin')
    await administrator.waitForURL('**/admin')
    await updateStatus('approved', 'Aprovar estudante')
    await student.getByRole('button', { name: 'Atualizar situação' }).click()
    await student.waitForURL('**/estudante')
    await student.goto(`${origin}/professor`)
    await student.waitForURL('**/estudante')
    await student.reload()
    await student.getByRole('heading', { name: 'Área de estudante' }).waitFor()

    mock.failProfile(true)
    await student.reload()
    await student.getByText('Não foi possível consultar a conta').waitFor()
    mock.failProfile(false)
    await student.getByRole('button', { name: 'Tentar novamente' }).click()
    await student.waitForURL('**/estudante')

    await updateStatus('disabled', 'Desativar conta')
    await student.goto(`${origin}/estudante`)
    await student.waitForURL('**/situacao-conta')
    await student
      .getByRole('heading', { name: 'Acesso indisponível' })
      .waitFor()
    await student.getByRole('button', { name: 'Sair', exact: true }).click()
    await student.waitForURL('**/entrar')
    await updateStatus('approved', 'Reativar conta')

    await student.goto(`${origin}/recuperar-senha`)
    await student.getByLabel('E-mail').fill(mock.accounts.student.email)
    await student.getByRole('button', { name: 'Solicitar link' }).click()
    await student
      .getByText('Se houver uma conta elegível', { exact: false })
      .waitFor()
    await student.goto(`${origin}/redefinir-senha`)
    await student.getByText('Abra um link válido', { exact: false }).waitFor()
    await student.goto(
      `${origin}/redefinir-senha?token_hash=recuperacao&type=recovery`,
    )
    await student.getByLabel('Nova senha', { exact: true }).waitFor()
    await student.goto(`${origin}/estudante`)
    await student.waitForURL('**/redefinir-senha')
    await student
      .getByLabel('Nova senha', { exact: true })
      .fill('Nova-senha-local-000')
    await student
      .getByLabel('Confirme a nova senha')
      .fill('Nova-senha-local-000')
    await student.getByRole('button', { name: 'Atualizar senha' }).click()
    await student.waitForURL('**/entrar')
    await student
      .getByText('Senha atualizada. Entre com a nova senha.')
      .waitFor()
    await login(student, 'student')
    await student.waitForURL('**/estudante')

    await student.evaluate(() => {
      const key = Object.keys(localStorage).find((item) =>
        item.endsWith('-auth-token'),
      )
      const saved = JSON.parse(localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify({ ...saved, expires_at: 1 }))
    })
    await student.reload()
    await student.waitForURL('**/entrar')
    await student
      .getByText('Sua sessão terminou. Entre novamente para continuar.')
      .waitFor()
    assert.deepEqual(pageErrors, [])
  },
)
