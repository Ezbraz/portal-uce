import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { chromium } from 'playwright-core'
import { pdfFixture, pngFixture } from './material-fixtures.mjs'

const id = (value) =>
  `00000000-0000-4000-8000-${String(value).padStart(12, '0')}`
const discipline = { id: id(1), name: 'UCE I', code: 'UCE-I' }
const term = {
  id: id(2),
  code: 'QA-01',
  starts_on: '2026-01-01',
  ends_on: '2026-06-30',
}
const profiles = Object.fromEntries(
  [
    ['student', 'student', 3],
    ['teacher', 'professor', 4],
    ['other', 'professor', 5],
    ['admin', 'admin', 6],
    ['member', 'student', 7],
    ['pending', 'student', 8],
    ['disabled', 'student', 9],
  ].map(([name, role, number]) => [
    name,
    {
      id: id(number),
      display_name: name,
      role,
      status: ['pending', 'disabled'].includes(name) ? name : 'approved',
    },
  ]),
)

test(
  'projetos, comentários e propostas no Chromium com API simulada em loopback',
  {
    skip: !process.env.UCE_TEST_CHROME_PATH && 'Informe UCE_TEST_CHROME_PATH.',
    timeout: process.env.UCE_TEST_UI_REVIEW === '1' ? 300_000 : 90_000,
  },
  async (t) => {
    let project
    let work
    let published
    let termRows = [term]
    let roster = []
    let failed = false
    let counter = 20
    const assets = []
    const objects = new Map()
    let failMaterialAssociation = false
    const comments = []
    let failCommentRequest = false
    const proposals = []
    const interests = []
    let failInterestRequest = false
    let concurrentInterest = false
    let failProposalRequest = false
    const requests = []
    const api = createServer(async (request, response) => {
      const { pathname, searchParams } = new URL(
        request.url,
        'http://127.0.0.1',
      )
      response.setHeader('Access-Control-Allow-Origin', '*')
      response.setHeader(
        'Access-Control-Allow-Headers',
        request.headers['access-control-request-headers'] ?? 'apikey',
      )
      response.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS')
      const send = (data, status = 200) =>
        response
          .writeHead(status, { 'Content-Type': 'application/json' })
          .end(JSON.stringify(data))
      if (request.method === 'OPTIONS') return response.writeHead(204).end()
      const chunks = []
      for await (const chunk of request) chunks.push(chunk)
      const actor = request.headers.authorization?.slice(7)
      const profile = profiles[actor]
      if (pathname === '/functions/v1/upload-project-material') {
        const headers = request.headers
        if (
          actor !== 'student' ||
          work?.status === 'in_review' ||
          headers['x-material-version'] !== work?.id
        )
          return send({ code: 'edit_forbidden' }, 403)
        const idValue = id(++counter)
        const objectPath = `${work.id}/${idValue}`
        const file = Buffer.concat(chunks)
        assert.equal(Number(headers['x-material-size']), file.length)
        objects.set(objectPath, { file, mime: headers['content-type'] })
        if (failMaterialAssociation)
          return send({ code: 'result_unconfirmed' }, 503)
        const asset = {
          id: idValue,
          version_id: work.id,
          storage_path: objectPath,
          storage_origin_version_id: null,
          external_url: null,
          label: decodeURIComponent(headers['x-material-label']),
          kind:
            headers['content-type'] === 'application/pdf'
              ? 'document'
              : 'image',
          created_at: new Date().toISOString(),
        }
        const replace = assets.findIndex(
          ({ id, version_id }) =>
            id === headers['x-material-replace'] && version_id === work.id,
        )
        if (replace !== -1) assets.splice(replace, 1)
        assets.push(asset)
        return send({ asset }, 201)
      }
      const storagePath =
        /^\/storage\/v1\/object\/uce-project-materials\/(.+)$/.exec(
          pathname,
        )?.[1]
      if (storagePath && request.method === 'GET') {
        const object = objects.get(storagePath)
        const authorized = assets.some(
          (asset) =>
            asset.storage_path === storagePath &&
            (asset.version_id === published?.id ||
              (profile &&
                ['student', project.teacher, 'admin'].includes(actor))),
        )
        if (!object || !authorized)
          return send(
            { statusCode: '404', error: 'not_found', code: 'NoSuchKey' },
            400,
          )
        return response
          .writeHead(200, { 'Content-Type': object.mime })
          .end(object.file)
      }
      const body = chunks.length
        ? JSON.parse(Buffer.concat(chunks).toString())
        : {}
      if (pathname === '/auth/v1/token') {
        const name = body.email?.split('@')[0]
        const user = profiles[name]
        if (!user)
          return send(
            { code: 'invalid_credentials', msg: 'Fixture login denied' },
            400,
          )
        const now = Math.floor(Date.now() / 1000)
        return send({
          access_token: name,
          refresh_token: `refresh-${name}`,
          token_type: 'bearer',
          expires_in: 3600,
          expires_at: now + 3600,
          user: {
            id: user.id,
            email: body.email,
            email_confirmed_at: '2026-01-01T00:00:00Z',
            aud: 'authenticated',
            app_metadata: {},
            user_metadata: {},
            created_at: '2026-01-01T00:00:00Z',
          },
        })
      }
      const canRead =
        project &&
        profile &&
        (actor === 'student' || actor === project.teacher || actor === 'admin')
      const canReview = canRead && actor !== 'student'
      const denied = () =>
        send({ code: '42501', message: 'Denied by fixture' }, 403)
      const resource = pathname.split('/').at(-1)
      const matchParam = (field, value) =>
        !searchParams.has(field) || searchParams.get(field) === `eq.${value}`
      if (resource === 'interests' && request.method === 'POST') {
        if (failInterestRequest)
          return send({ code: 'TEST', message: 'Unavailable' }, 503)
        if (
          profile?.status !== 'approved' ||
          !['student', 'professor'].includes(profile.role) ||
          Object.keys(body).join() !== 'proposal_id' ||
          !proposals.some(
            ({ id, moderation_status }) =>
              id === body.proposal_id && moderation_status === 'approved',
          )
        )
          return denied()
        if (
          interests.some(
            (row) =>
              row.profile_id === profile.id &&
              row.proposal_id === body.proposal_id,
          )
        )
          return send({ code: '23505' }, 409)
        interests.push({
          id: id(500 + interests.length),
          profile_id: profile.id,
          proposal_id: body.proposal_id,
          created_at: '2026-12-11T12:00:00Z',
        })
        return concurrentInterest
          ? send({ code: '23505' }, 409)
          : send(null, 201)
      }
      if (pathname === '/functions/v1/receive-proposal') {
        if (failProposalRequest)
          return send({ code: 'temporarily_unavailable' }, 503)
        const { kind, title, description, contactName, contactEmail } = body
        proposals.push({
          id: id(300 + proposals.length),
          kind,
          title,
          description,
          development_stage: 'available',
          moderation_status: 'pending',
          created_at: '2026-12-11T12:00:00Z',
          proposal_contacts:
            contactName || contactEmail
              ? {
                  contact_name: contactName || null,
                  contact_email: contactEmail || null,
                }
              : null,
        })
        return send({ code: 'accepted' }, 202)
      }
      const sendComments = (items) => {
        response.setHeader('Access-Control-Expose-Headers', 'Content-Range')
        response.setHeader(
          'Content-Range',
          items.length ? `0-${items.length - 1}/${items.length}` : '*/0',
        )
        return send(items)
      }
      if (pathname === '/functions/v1/receive-comment') {
        if (failCommentRequest) return send({ message: 'Unavailable' }, 503)
        if (!published || body.projectId !== project.id)
          return send({ message: 'Unavailable' }, 404)
        comments.push({
          id: String(comments.length + 1),
          project_id: project.id,
          author_name: body.name,
          body: body.comment,
          created_at: '2026-12-11T12:00:00Z',
          moderation_status: 'pending',
        })
        return send({ code: 'accepted' }, 202)
      }
      if (pathname.includes('/rpc/')) {
        requests.push([resource, body])
        if (resource === 'search_project_students') {
          if (
            !canReview ||
            work?.status === 'in_review' ||
            body.target_project_id !== project.id
          )
            return denied()
          return send(
            'Participante fictício'
              .toLowerCase()
              .startsWith(body.search_name.toLowerCase()) &&
              !roster.some(
                ({ profile_id }) => profile_id === profiles.member.id,
              )
              ? [
                  {
                    profile_id: profiles.member.id,
                    display_name: 'Participante fictício',
                  },
                ]
              : [],
          )
        }
        if (['select_proposal', 'advance_proposal'].includes(resource)) {
          const row = proposals.find(({ id }) => id === body.target_proposal_id)
          if (
            !canReview ||
            (resource === 'select_proposal'
              ? body.target_project_id
              : row?.project_id) !== project.id
          )
            return denied()
          if (
            resource === 'select_proposal' &&
            row?.moderation_status === 'approved' &&
            row.development_stage === 'available'
          ) {
            row.development_stage = 'under_evaluation'
            row.project_id = project.id
          } else if (
            resource === 'advance_proposal' &&
            ((row.development_stage === 'under_evaluation' &&
              body.next_stage === 'in_development') ||
              (row.development_stage === 'in_development' &&
                body.next_stage === 'completed'))
          ) {
            row.development_stage = body.next_stage
          } else return send({ code: '23514' }, 400)
          return send(null)
        }
        if (resource === 'moderate_proposal') {
          const proposal = proposals.find(
            ({ id }) => id === body.target_proposal_id,
          )
          if (actor !== 'admin' || proposal?.moderation_status !== 'pending')
            return denied()
          proposal.moderation_status = body.approve ? 'approved' : 'rejected'
          return send(null)
        }
        if (resource === 'moderate_comment') {
          const comment = comments.find(
            ({ id }) => id === body.target_comment_id,
          )
          if (!canReview || !comment || comment.moderation_status !== 'pending')
            return denied()
          comment.moderation_status = body.approve ? 'approved' : 'rejected'
          return send(null)
        }
        if (resource === 'read_project_team')
          return send(
            canRead
              ? [
                  {
                    profile_id: profiles[project.teacher].id,
                    display_name: project.teacher,
                    role: 'professor',
                    approved: true,
                    can_edit: false,
                  },
                  ...roster,
                ]
              : [],
          )
        if (resource === 'create_project' && actor === 'student') {
          project = {
            id: id(10),
            discipline_id: discipline.id,
            academic_term_id: term.id,
            responsible_professor_id: profiles.teacher.id,
            created_by: profiles.student.id,
            working_version_id: id(11),
            published_version_id: null,
            teacher: 'teacher',
            disciplines: discipline,
            academic_terms: term,
          }
          work = {
            id: id(11),
            version_number: 1,
            updated_at: '2026-01-01T00:00:00Z',
            status: 'draft',
          }
          roster = [
            {
              profile_id: profiles.student.id,
              display_name: 'student',
              role: 'student',
              approved: true,
              can_edit: true,
            },
          ]
          return send(project.id)
        }
        if (
          resource === 'save_project_work' &&
          actor === 'student' &&
          work?.status !== 'in_review'
        ) {
          assert.equal(body.expected_updated_at, work.updated_at)
          for (const [key, value] of Object.entries(body))
            if (key.startsWith('new_')) work[key.slice(4)] = value
          if (body.submit_for_review) {
            work.status = 'in_review'
            work.review_token = id(++counter)
            work.review_notes = null
          }
          work.updated_at = new Date(
            1800000000000 + ++counter * 1000,
          ).toISOString()
          return send(work.updated_at)
        }
        if (resource === 'review_project_version' && canReview) {
          assert.equal(body.submission_token, work.review_token)
          if (body.approve) {
            published = { ...work, status: 'approved' }
            project.published_version_id = work.id
            project.working_version_id = null
            work = null
          } else {
            work.status = 'changes_requested'
            work.review_notes = body.notes
          }
          return send(null)
        }
        if (
          resource === 'open_project_revision' &&
          actor === 'student' &&
          published &&
          !work
        ) {
          work = {
            ...published,
            id: id(12),
            version_number: 2,
            status: 'draft',
            review_token: null,
          }
          project.working_version_id = work.id
          assets.push(
            ...assets
              .filter(({ version_id }) => version_id === published.id)
              .map((asset) => ({
                ...asset,
                id: id(++counter),
                version_id: work.id,
              })),
          )
          return send(work.id)
        }
        if (
          resource === 'set_project_member' &&
          canReview &&
          work?.status !== 'in_review'
        ) {
          roster = roster.filter(
            ({ profile_id }) => profile_id !== body.target_profile_id,
          )
          if (!body.remove_member)
            roster.push({
              profile_id: profiles.member.id,
              display_name: 'Participante fictício',
              role: 'student',
              approved: true,
              can_edit: body.allow_edit,
            })
          return send(null)
        }
        if (
          resource === 'add_project_asset' &&
          actor === 'student' &&
          work?.status !== 'in_review'
        ) {
          const asset = {
            id: id(80),
            kind: 'link',
            label: body.material_label,
            external_url: body.url,
            version_id: work.id,
          }
          assets.push(asset)
          return send(asset.id)
        }
        if (resource === 'save_academic_term' && actor === 'admin') {
          const termId = body.target_term_id ?? id(90)
          termRows = [
            ...termRows.filter(({ id }) => id !== termId),
            {
              id: termId,
              code: body.term_code,
              starts_on: body.term_start,
              ends_on: body.term_end,
            },
          ]
          return send(termId)
        }
        return denied()
      }
      switch (resource) {
        case 'interests':
          return send(
            interests.filter(
              (row) =>
                row.profile_id === profile?.id &&
                matchParam('proposal_id', row.proposal_id),
            ),
          )
        case 'proposal_interest_details': {
          const rows = interests
            .filter(
              (row) =>
                (actor === 'admin' || row.profile_id === profile?.id) &&
                matchParam('profile_id', row.profile_id),
            )
            .map((row) => {
              const { title, description, kind, development_stage } =
                proposals.find(({ id }) => id === row.proposal_id)
              const { display_name, role } = Object.values(profiles).find(
                ({ id }) => id === row.profile_id,
              )
              return {
                ...row,
                title,
                description,
                kind,
                development_stage,
                display_name,
                role,
              }
            })
            .filter(
              (row) =>
                matchParam('role', row.role) &&
                matchParam('kind', row.kind) &&
                matchParam('development_stage', row.development_stage),
            )
          return sendComments(rows)
        }
        case 'published_proposal_projects':
          return send(
            published
              ? proposals
                  .filter(
                    (row) =>
                      row.project_id === project.id &&
                      row.moderation_status === 'approved' &&
                      matchParam('proposal_id', row.id),
                  )
                  .map((row) => ({ project_id: row.project_id }))
              : [],
          )
        case 'project_proposal_details':
          return sendComments(
            canRead
              ? proposals
                  .filter(
                    (row) =>
                      row.project_id === project.id &&
                      matchParam('project_id', row.project_id),
                  )
                  .map((row) => ({
                    proposal_id: row.id,
                    title: row.title,
                    kind: row.kind,
                    development_stage: row.development_stage,
                  }))
              : [],
          )
        case 'approved_proposals':
        case 'proposals': {
          const isPublic = resource === 'approved_proposals'
          const matches = (field, value) =>
            !searchParams.has(field) ||
            searchParams.get(field) === `eq.${value}`
          const words = searchParams.getAll('or').map((filter) => {
            const match =
              /^\(title\.ilike\.%([\p{L}\p{N}]+)%,description\.ilike\.%\1%\)$/u.exec(
                filter,
              )
            assert.ok(match, filter)
            return match[1].toLowerCase()
          })
          const rows = proposals.filter(
            (row) =>
              (isPublic
                ? row.moderation_status === 'approved'
                : actor === 'admin') &&
              ['id', 'kind', 'development_stage', 'moderation_status'].every(
                (field) => matches(field, row[field]),
              ) &&
              words.every((word) =>
                [row.title, row.description].some((value) =>
                  value.toLowerCase().includes(word),
                ),
              ) &&
              (!searchParams.has('created_at') ||
                searchParams
                  .getAll('created_at')
                  .every((value) =>
                    value.startsWith('gte.')
                      ? row.created_at >= value.slice(4)
                      : row.created_at < value.slice(3),
                  )),
          )
          const direction = searchParams
            .get('order')
            ?.startsWith('created_at.desc')
            ? -1
            : 1
          rows.sort(
            (a, b) =>
              direction * a.created_at.localeCompare(b.created_at) ||
              a.id.localeCompare(b.id),
          )
          const offset = Number(searchParams.get('offset') ?? 0)
          const limit = Number(searchParams.get('limit') ?? rows.length)
          const items = rows.slice(offset, offset + limit)
          response.setHeader('Access-Control-Expose-Headers', 'Content-Range')
          response.setHeader(
            'Content-Range',
            items.length
              ? `${offset}-${offset + items.length - 1}/${rows.length}`
              : '*/0',
          )
          return send(
            isPublic
              ? items.map(
                  ({
                    id,
                    kind,
                    title,
                    description,
                    development_stage,
                    created_at,
                  }) => ({
                    id,
                    kind,
                    title,
                    description,
                    development_stage,
                    created_at,
                  }),
                )
              : items,
          )
        }
        case 'profiles':
          if (searchParams.get('select')?.includes('profile_academic_data')) {
            return sendComments(
              actor === 'admin'
                ? Object.values(profiles).map((account) => ({
                    ...account,
                    profile_academic_data:
                      account.role === 'student'
                        ? {
                            enrollment_number: 'DEMO-01',
                            academic_program: 'Curso de demonstração',
                          }
                        : null,
                  }))
                : [],
            )
          }
          return send(profile && profile.status !== 'disabled' ? [profile] : [])
        case 'profile_academic_data':
          return send([])
        case 'disciplines':
          return send([discipline])
        case 'academic_terms':
          return send(termRows)
        case 'project_people':
          return send([profiles.teacher, profiles.other])
        case 'projects':
          return failed
            ? send({ code: 'TEST', message: 'Connection fixture' }, 500)
            : send(canRead ? [project] : [])
        case 'project_versions':
          return send(canRead ? [work, published].filter(Boolean) : [])
        case 'project_assets':
          return send(canRead ? assets : [])
        case 'project_members':
          return send(
            canRead && actor === 'student' ? [{ project_id: project.id }] : [],
          )
        case 'published_projects':
          return send(
            published
              ? [
                  {
                    ...published,
                    id: project.id,
                    version_id: published.id,
                    disciplines: discipline,
                    academic_terms: term,
                    professor_name: 'teacher',
                    student_names: ['student'],
                  },
                ]
              : [],
          )
        case 'published_project_assets':
          return send(
            assets.filter(
              ({ version_id }) =>
                searchParams.get('version_id') === `eq.${version_id}`,
            ),
          )
        case 'published_project_comments':
          return sendComments(
            comments.filter((entry) => entry.moderation_status === 'approved'),
          )
        case 'comments': {
          const status = searchParams.get('moderation_status')
          return sendComments(
            canReview
              ? comments.filter(
                  (entry) =>
                    !status || `eq.${entry.moderation_status}` === status,
                )
              : [],
          )
        }
        case 'published_project_professors':
          return send([])
        default:
          return send({ message: 'Unexpected fixture resource' }, 404)
      }
    })
    await new Promise((resolve) => api.listen(0, '127.0.0.1', resolve))
    t.after(
      () =>
        new Promise((resolve) => {
          api.close(resolve)
          api.closeAllConnections()
        }),
    )
    const apiOrigin = `http://127.0.0.1:${api.address().port}`
    process.env.VITE_SUPABASE_URL = apiOrigin
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY =
      'sb_publishable_portal_uce_workflow_fixture'
    const { build, createServer: vite, preview } = await import('vite')
    const app = await (async () => {
      if (process.env.UCE_TEST_UI_REVIEW === '1') {
        const config = {
          mode: 'test',
          build: { outDir: 'coverage/ui-review-build' },
        }
        await build(config)
        return preview({ ...config, preview: { host: '127.0.0.1', port: 0 } })
      }
      const server = await vite({
        mode: 'test',
        server: { host: '127.0.0.1', port: 0 },
      })
      await server.listen()
      return server
    })()
    t.after(() => app.close())
    const origin = `http://127.0.0.1:${app.httpServer.address().port}`
    const browser = await chromium.launch({
      executablePath: process.env.UCE_TEST_CHROME_PATH,
    })
    t.after(() => browser.close())
    async function newPage() {
      const page = await browser.newPage()
      page.setDefaultTimeout(10000)
      page.on('dialog', (dialog) => void dialog.accept())
      await page.route('**/*', (route) =>
        [origin, apiOrigin].includes(new URL(route.request().url()).origin)
          ? route.continue()
          : route.abort(),
      )
      return page
    }
    async function login(name, area) {
      const page = await newPage()
      await page.goto(`${origin}/entrar`)
      await page.getByLabel('E-mail').fill(`${name}@example.invalid`)
      await page.getByLabel('Senha', { exact: true }).fill('Teste-isolado-00')
      await page.getByRole('button', { name: 'Entrar', exact: true }).click()
      await page.waitForURL(`**/${area}`)
      return page
    }
    const student = await login('student', 'estudante')
    await student.goto(`${origin}/estudante/projetos/novo`)
    await student.getByLabel('Disciplina').selectOption(discipline.id)
    await student.getByLabel('Período letivo').selectOption(term.id)
    await student
      .getByLabel('Professor orientador')
      .selectOption(profiles.teacher.id)
    await student.getByRole('button', { name: 'Criar rascunho' }).click()
    await student.getByRole('button', { name: 'Salvar rascunho' }).click()
    await student.getByText('Rascunho salvo.').waitFor()
    await student.getByRole('button', { name: 'Enviar para avaliação' }).click()
    await student
      .getByText('Preencha este campo antes de enviar.')
      .first()
      .waitFor()
    assert.equal(
      requests.filter(([name]) => name === 'save_project_work').length,
      1,
    )
    const teacher = await login('teacher', 'professor')
    const path = `/projetos/${project.id}`
    await teacher.goto(`${origin}/professor${path}`)
    await teacher.getByLabel('Nome do estudante').fill('Participante')
    await teacher.getByRole('button', { name: 'Buscar estudante' }).click()
    await teacher
      .getByLabel('Estudante encontrado')
      .selectOption(profiles.member.id)
    await teacher.getByRole('button', { name: 'Vincular estudante' }).click()
    await teacher.getByText('Participante fictício').waitFor()
    const other = await login('other', 'professor')
    await other.goto(`${origin}/professor${path}`)
    await other
      .getByText('O projeto não existe ou sua conta não tem acesso.')
      .waitFor()

    await student
      .getByLabel('Título', { exact: true })
      .fill('Primeira publicação')
    await student
      .getByLabel('Descrição', { exact: true })
      .fill('Descrição de teste')
    await student
      .getByLabel('Objetivos', { exact: true })
      .fill('Objetivos de teste')
    await student.getByLabel('Rótulo do link').fill('Referência')
    await student
      .getByLabel('URL HTTPS')
      .fill('https://example.invalid/material')
    await student.getByRole('button', { name: 'Adicionar link' }).click()
    await student.getByText('Link incluído na versão em trabalho.').waitFor()
    const fileInput = student.getByLabel('Arquivo', { exact: true })
    const caption = student.getByLabel('Legenda ou descrição do arquivo')
    const sendFile = student.getByRole('button', {
      name: 'Enviar arquivo',
      exact: true,
    })
    const imageFile = {
      name: 'imagem.png',
      mimeType: 'image/png',
      buffer: pngFixture,
    }
    await fileInput.setInputFiles({
      name: 'grande.pdf',
      mimeType: 'application/pdf',
      buffer: Buffer.alloc(5242881),
    })
    await student.getByText('O arquivo excede o limite de 5 MB.').waitFor()
    await fileInput.setInputFiles(imageFile)
    await caption.fill('Imagem original')
    await sendFile.click()
    await student.getByText('Arquivo incluído na versão em trabalho.').waitFor()
    await fileInput.setInputFiles({
      name: 'relatorio.pdf',
      mimeType: 'application/pdf',
      buffer: pdfFixture(5242880),
    })
    await caption.fill('Relatório de teste')
    failMaterialAssociation = true
    await sendFile.click()
    await student
      .getByText('Não foi possível confirmar o envio.', { exact: false })
      .waitFor()
    assert.equal(await caption.inputValue(), 'Relatório de teste')
    failMaterialAssociation = false
    await sendFile.click()
    await student.getByText('Arquivo incluído na versão em trabalho.').waitFor()
    await student.getByRole('button', { name: 'Enviar para avaliação' }).click()
    const confirmSend = student.getByRole('alertdialog', {
      name: 'Enviar versão para avaliação',
    })
    await confirmSend.waitFor()
    assert.equal(
      await confirmSend
        .getByRole('button', { name: 'Cancelar' })
        .evaluate((node) => node === node.ownerDocument.activeElement),
      true,
    )
    const savesBeforeCancel = requests.filter(
      ([name]) => name === 'save_project_work',
    ).length
    for (const [key, focus] of [
      ['Tab', 'Confirmar envio'],
      ['Tab', 'Cancelar'],
      ['Shift+Tab', 'Confirmar envio'],
    ]) {
      await student.keyboard.press(key)
      assert.ok(
        await confirmSend
          .getByRole('button', { name: focus })
          .evaluate(
            (node) =>
              node === node.ownerDocument.activeElement &&
              !node.closest('[aria-hidden="true"]'),
          ),
      )
    }
    if (process.env.UCE_TEST_UI_REVIEW === '1') {
      const { auditDialog } = await import('./ui-audit.mjs')
      await auditDialog(student, 'confirmacao-envio')
    }
    await student.keyboard.press('Escape')
    await confirmSend.waitFor({ state: 'hidden' })
    await student.waitForFunction(
      () =>
        globalThis.document.activeElement?.textContent?.trim() ===
        'Enviar para avaliação',
    )
    assert.equal(
      requests.filter(([name]) => name === 'save_project_work').length,
      savesBeforeCancel,
    )
    await student.getByRole('button', { name: 'Enviar para avaliação' }).click()
    await confirmSend.getByRole('button', { name: 'Confirmar envio' }).click()
    await student.getByText('Aguardando avaliação', { exact: true }).waitFor()
    await student
      .getByRole('button', { name: 'Ampliar Imagem original' })
      .waitFor()
    const admin = await login('admin', 'admin')
    await admin.goto(`${origin}/admin${path}`)
    await admin
      .getByRole('button', { name: 'Ampliar Imagem original' })
      .waitFor()
    await student.goto(`${origin}/estudante${path}/editar`)
    await student.getByText('Edição indisponível').waitFor()
    const visitor = await newPage()
    const imageInReview = assets.find(({ kind }) => kind === 'image')
    const materialUrl = `${apiOrigin}/storage/v1/object/uce-project-materials/${imageInReview.storage_path}`
    for (const [page, bearer] of [
      [other, 'other'],
      [visitor, process.env.VITE_SUPABASE_PUBLISHABLE_KEY],
    ]) {
      const response = await page.request.get(materialUrl, {
        headers: {
          apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
          Authorization: `Bearer ${bearer}`,
        },
      })
      assert.equal(response.status(), 400)
      assert.equal((await response.json()).code, 'NoSuchKey')
    }
    await visitor.goto(`${origin}${path}`)
    await visitor
      .getByRole('heading', { name: 'Projeto indisponível' })
      .waitFor()
    await teacher.goto(`${origin}/professor/avaliacoes`)
    await teacher.getByRole('link', { name: 'Abrir avaliação' }).click()
    const privateImage = teacher.getByRole('button', {
      name: 'Ampliar Imagem original',
    })
    await privateImage.click()
    await teacher.getByRole('dialog', { name: 'Imagem original' }).waitFor()
    await teacher.keyboard.press('Escape')
    await teacher.getByRole('dialog').waitFor({ state: 'hidden' })
    const privateDownload = teacher.waitForEvent('download')
    await teacher
      .getByRole('button', { name: 'Relatório de teste', exact: true })
      .click()
    assert.equal(
      (await privateDownload).suggestedFilename(),
      'Relatório de teste.pdf',
    )
    await teacher
      .getByLabel('Justificativa dos ajustes')
      .fill('Detalhar o impacto.')
    await teacher.getByRole('button', { name: 'Solicitar ajustes' }).click()
    await teacher
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Enviar parecer' })
      .click()
    await teacher.getByText('Parecer enviado. Ajustes solicitados.').waitFor()
    await student.goto(`${origin}/estudante${path}/editar`)
    await student.getByText('Detalhar o impacto.').waitFor()
    await student.getByLabel('Resultados e impactos').fill('Impacto descrito.')
    await student.getByRole('button', { name: 'Enviar para avaliação' }).click()
    await student
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Confirmar envio' })
      .click()
    await student.getByText('Aguardando avaliação', { exact: true }).waitFor()
    await teacher.reload()
    await teacher.getByRole('button', { name: 'Aprovar e publicar' }).click()
    await teacher
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Confirmar publicação' })
      .click()
    await teacher.getByText('Versão aprovada e publicada.').waitFor()
    await visitor.goto(`${origin}/projetos`)
    await visitor.getByRole('link', { name: 'Primeira publicação' }).click()
    await visitor
      .getByRole('button', { name: 'Ampliar Imagem original' })
      .waitFor()
    await visitor
      .getByRole('button', { name: 'Relatório de teste', exact: true })
      .waitFor()
    await visitor.getByText('Nenhum comentário publicado').waitFor()
    const author = visitor.getByLabel('Seu nome')
    const commentInput = visitor.getByRole('textbox', {
      name: 'Comentário',
      exact: true,
    })
    const sendComment = visitor.getByRole('button', {
      name: 'Enviar comentário',
    })
    await author.fill('Visitante de teste')
    const literalComment = '<img src=x onerror=alert(1)>'
    await commentInput.fill(literalComment)
    failCommentRequest = true
    await sendComment.click()
    await visitor
      .getByRole('alert')
      .filter({ hasText: /confirmar o envio/i })
      .waitFor()
    assert.equal(await commentInput.inputValue(), literalComment)
    failCommentRequest = false
    await sendComment.click()
    await visitor
      .getByText('Comentário recebido. Ele será analisado antes da publicação.')
      .waitFor()
    assert.equal(await commentInput.inputValue(), '')
    assert.equal(
      await visitor.getByText(literalComment, { exact: true }).count(),
      0,
    )
    await other.goto(`${origin}/professor/comentarios`)
    await other.getByText('Nenhum comentário encontrado').waitFor()
    await teacher.goto(`${origin}/professor/comentarios`)
    await teacher.getByText(literalComment, { exact: true }).waitFor()
    await teacher.getByRole('button', { name: 'Aprovar', exact: true }).click()
    await teacher.getByText('Nenhum comentário encontrado').waitFor()
    await visitor.reload()
    await visitor.getByText(literalComment, { exact: true }).waitFor()
    assert.equal(await visitor.locator('img[src="x"]').count(), 0)
    await author.fill('Outro visitante')
    await commentInput.fill('Comentário aguardando decisão administrativa.')
    await sendComment.click()
    await visitor
      .getByText('Comentário recebido. Ele será analisado antes da publicação.')
      .waitFor()
    await teacher.goto(`${origin}/professor${path}`)
    await visitor
      .getByRole('heading', { name: 'Primeira publicação' })
      .waitFor()
    await student.reload()
    await student.getByRole('button', { name: 'Abrir revisão' }).click()
    await student
      .getByRole('button', { name: 'Substituir Imagem original' })
      .click()
    await fileInput.setInputFiles(imageFile)
    await caption.fill('Imagem substituta')
    await student.getByRole('button', { name: 'Enviar substituição' }).click()
    await student
      .getByText('Arquivo substituído na versão em trabalho.')
      .waitFor()
    await student
      .getByLabel('Título', { exact: true })
      .fill('Publicação atualizada')
    await student.getByRole('button', { name: 'Enviar para avaliação' }).click()
    await student
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Confirmar envio' })
      .click()
    await student
      .getByText('Atualização pendente · Aguardando avaliação')
      .waitFor()
    await visitor.reload()
    await visitor
      .getByRole('heading', { name: 'Primeira publicação' })
      .waitFor()
    await visitor
      .getByRole('button', { name: 'Ampliar Imagem original' })
      .waitFor()
    assert.equal(
      await visitor
        .getByRole('button', { name: 'Ampliar Imagem substituta' })
        .count(),
      0,
    )
    await teacher.reload()
    await teacher.getByRole('button', { name: 'Aprovar e publicar' }).click()
    await teacher
      .getByRole('alertdialog')
      .getByRole('button', { name: 'Confirmar publicação' })
      .click()
    await teacher.getByText('Versão aprovada e publicada.').waitFor()
    await visitor.reload()
    await visitor
      .getByRole('heading', { name: 'Publicação atualizada' })
      .waitFor()
    await visitor
      .getByRole('button', { name: 'Ampliar Imagem substituta' })
      .waitFor()
    assert.equal(
      await visitor
        .getByRole('button', { name: 'Ampliar Imagem original' })
        .count(),
      0,
    )
    await admin.goto(`${origin}/admin/comentarios`)
    await admin
      .getByText('Comentário aguardando decisão administrativa.')
      .waitFor()
    await admin.getByRole('button', { name: 'Rejeitar', exact: true }).click()
    await admin.getByText('Nenhum comentário encontrado').waitFor()
    await visitor.reload()
    await visitor.getByText(literalComment, { exact: true }).waitFor()
    assert.equal(
      await visitor
        .getByText('Comentário aguardando decisão administrativa.')
        .count(),
      0,
    )
    await admin.goto(`${origin}/admin/periodos`)
    const newTerm = admin
      .locator('section')
      .filter({ has: admin.getByRole('heading', { name: 'Novo período' }) })
    await newTerm.getByLabel('Código').fill('QA-02')
    await newTerm.getByLabel('Início').fill('2026-08-01')
    await newTerm.getByLabel('Término').fill('2026-12-01')
    await newTerm.getByRole('button', { name: 'Cadastrar período' }).click()
    await admin.getByText('Período cadastrado.').waitFor()
    failed = true
    await student.goto(`${origin}/estudante/projetos`)
    await student.getByText('Projetos indisponíveis').waitFor()
    failed = false
    await student.getByRole('button', { name: 'Tentar novamente' }).click()
    await student.getByText('Publicação atualizada').waitFor()

    await visitor.goto(`${origin}/propostas`)
    await visitor.getByText('Nenhuma proposta encontrada').waitFor()
    await visitor.getByRole('link', { name: 'Nova proposta' }).click()
    const submitProposal = visitor.getByRole('button', {
      name: 'Enviar proposta',
    })
    await submitProposal.click()
    await visitor.getByText('Informe o título.').waitFor()
    const title = visitor.getByLabel('Título', { exact: true })
    const description = visitor.getByLabel('Descrição', { exact: true })
    await title.fill('Tema teste')
    await description.fill('Oficina <img src=x onerror=alert(1)>')
    failProposalRequest = true
    await submitProposal.click()
    await visitor
      .getByRole('alert')
      .filter({ hasText: /confirmar o envio/i })
      .waitFor()
    assert.equal(await title.inputValue(), 'Tema teste')
    failProposalRequest = false
    await submitProposal.click()
    await visitor
      .getByText('Proposta recebida. Ela será analisada antes da publicação.')
      .waitFor()
    assert.equal(await title.inputValue(), '')
    await visitor
      .getByRole('radio', { name: 'Solicitação de projeto ou serviço' })
      .check()
    await title.fill('Solicitação teste')
    await description.fill('Apoio à comunidade')
    await visitor.getByLabel('Nome de contato').fill('Contato privado de teste')
    await visitor
      .getByLabel('E-mail de contato')
      .fill('privado@example.invalid')
    await submitProposal.click()
    await visitor
      .getByText('Proposta recebida. Ela será analisada antes da publicação.')
      .waitFor()

    await visitor.goto(`${origin}/propostas/${proposals[0].id}`)
    await visitor.getByText('Proposta indisponível').waitFor()
    await teacher.goto(`${origin}/admin/propostas`)
    await teacher.waitForURL('**/professor')
    await admin.goto(`${origin}/admin/propostas`)
    await admin.getByLabel('Data de envio').fill('2026-12-11')
    await admin
      .getByLabel('Tipo', { exact: true })
      .selectOption('project_service_request')
    await admin.getByText('privado@example.invalid').waitFor()
    await admin.getByRole('button', { name: 'Rejeitar', exact: true }).click()
    await admin.getByText('Proposta rejeitada.').waitFor()
    await admin
      .getByLabel('Tipo', { exact: true })
      .selectOption('topic_suggestion')
    await admin.getByRole('button', { name: 'Aprovar', exact: true }).click()
    await admin.getByText('Proposta aprovada e publicada.').waitFor()

    await visitor.goto(`${origin}/propostas/${proposals[1].id}`)
    await visitor.getByText('Proposta indisponível').waitFor()
    await visitor.goto(
      `${origin}/propostas?tipo=topic_suggestion&situacao=available`,
    )
    await visitor.getByRole('link', { name: 'Tema teste' }).waitFor()
    await visitor.getByLabel('Buscar propostas').fill('Tema, Oficina %')
    await visitor.getByRole('button', { name: 'Buscar', exact: true }).click()
    await visitor.getByRole('link', { name: 'Tema teste' }).click()
    await visitor
      .getByText('Oficina <img src=x onerror=alert(1)>', { exact: true })
      .waitFor()
    assert.equal(await visitor.locator('img[src="x"]').count(), 0)
    assert.equal(await visitor.getByText('privado@example.invalid').count(), 0)

    for (let number = 1; number <= 13; number++)
      proposals.push({
        ...proposals[0],
        id: id(400 + number),
        title: `Mural paginado ${number}`,
        created_at: '2026-12-10T12:00:00Z',
      })
    await visitor.goto(`${origin}/propostas`)
    await visitor.getByText('Página 1 de 2').waitFor()
    await visitor.getByRole('link', { name: 'Tema teste' }).waitFor()
    await visitor.getByLabel('Ordenar por data').selectOption('antigas')
    await visitor
      .getByRole('link', { name: 'Mural paginado 1', exact: true })
      .waitFor()
    assert.equal(
      await visitor.getByRole('link', { name: 'Tema teste' }).count(),
      0,
    )
    await visitor.getByRole('button', { name: 'Próxima', exact: true }).click()
    await visitor.getByText('Página 2 de 2').waitFor()
    await visitor.getByRole('link', { name: 'Tema teste' }).waitFor()
    assert.equal(new URL(visitor.url()).searchParams.get('pagina'), '2')

    const proposalPath = `/propostas/${proposals[0].id}`
    await visitor.goto(`${origin}${proposalPath}`)
    await visitor.getByRole('link', { name: 'Entre na sua conta' }).waitFor()
    assert.equal(
      await visitor
        .getByRole('button', { name: 'Manifestar interesse' })
        .count(),
      0,
    )
    const pending = await login('pending', 'aguardando-aprovacao')
    await pending.goto(`${origin}${proposalPath}`)
    await pending
      .getByText('Sua conta aguarda aprovação.', { exact: false })
      .waitFor()
    assert.equal(
      await pending
        .getByRole('button', { name: 'Manifestar interesse' })
        .count(),
      0,
    )

    await student.goto(`${origin}${proposalPath}`)
    const interestButton = student.getByRole('button', {
      name: 'Manifestar interesse',
    })
    failInterestRequest = true
    await interestButton.click()
    await student
      .getByText('Não foi possível confirmar o registro.', { exact: false })
      .waitFor()
    failInterestRequest = false
    await interestButton.click()
    await student.getByText('Interesse registrado com sucesso.').waitFor()
    await student.reload()
    await student
      .getByText('Você já manifestou interesse nesta proposta.')
      .waitFor()
    await student.getByRole('link', { name: 'Ver meus interesses' }).click()
    await student.getByRole('link', { name: 'Tema teste' }).waitFor()
    await other.goto(`${origin}/professor/interesses`)
    await other.getByText('Nenhum interesse encontrado').waitFor()

    await teacher.goto(`${origin}${proposalPath}`)
    concurrentInterest = true
    await teacher.getByRole('button', { name: 'Manifestar interesse' }).click()
    await teacher
      .getByText('Você já manifestou interesse nesta proposta.')
      .waitFor()
    concurrentInterest = false
    await teacher.getByRole('link', { name: 'Ver meus interesses' }).click()
    await teacher.getByRole('link', { name: 'Tema teste' }).waitFor()
    await admin.goto(`${origin}/admin/interesses`)
    const records = admin.getByRole('list', {
      name: 'Manifestações de interesse',
    })
    await records.getByText('student', { exact: false }).waitFor()
    await records.getByText('teacher', { exact: false }).waitFor()
    await admin.getByLabel('Papel', { exact: true }).selectOption('professor')
    await records.getByText('teacher', { exact: false }).waitFor()
    assert.equal(
      await records.getByText('student', { exact: false }).count(),
      0,
    )

    await other.goto(`${origin}/professor/propostas`)
    await other.getByText('Nenhum projeto autorizado').waitFor()
    assert.ok(
      await other
        .getByRole('button', { name: 'Selecionar proposta' })
        .first()
        .isDisabled(),
    )
    await teacher.goto(`${origin}/professor/propostas`)
    await teacher.getByLabel('Projeto para vínculo').selectOption(project.id)
    await teacher
      .getByRole('listitem')
      .filter({ has: teacher.getByRole('link', { name: 'Tema teste' }) })
      .getByRole('button', { name: 'Selecionar proposta' })
      .click()
    await teacher
      .getByText('“Tema teste” vinculada ao projeto e em avaliação.')
      .waitFor()
    await teacher.getByRole('link', { name: 'Abrir projeto vinculado' }).click()
    await teacher
      .getByRole('button', { name: 'Iniciar desenvolvimento' })
      .click()
    await teacher
      .getByText('Situação atualizada para “Em desenvolvimento”.')
      .waitFor()
    await visitor.reload()
    await visitor.getByText('Em desenvolvimento', { exact: true }).waitFor()
    const publicProject = visitor.getByRole('link', {
      name: 'Ver projeto vinculado',
    })
    await publicProject.waitFor()
    assert.equal(await publicProject.getAttribute('href'), path)
    await teacher.getByRole('button', { name: 'Concluir proposta' }).click()
    await teacher.getByText('Situação atualizada para “Concluída”.').waitFor()
    await admin.goto(`${origin}/admin/propostas/selecionar`)
    await admin.getByLabel('Projeto para vínculo').selectOption(project.id)
    await admin
      .getByRole('listitem')
      .filter({
        has: admin.getByRole('link', { name: 'Mural paginado 1', exact: true }),
      })
      .getByRole('button', { name: 'Selecionar proposta' })
      .click()
    await admin
      .getByText('“Mural paginado 1” vinculada ao projeto e em avaliação.')
      .waitFor()
    if (process.env.UCE_TEST_UI_REVIEW === '1') {
      const { auditRoutes } = await import('./ui-audit.mjs')
      const blocked = await login('disabled', 'situacao-conta')
      const publicPages = [
        ['/', 'inicio'],
        ['/projetos', 'catalogo'],
        [path, 'projeto-publicado'],
        ['/propostas', 'mural'],
        [proposalPath],
        ['/propostas/nova', 'enviar-proposta'],
        ['/sobre'],
        ['/rota-inexistente'],
      ]
      const authPages = [
        ['/entrar', 'entrar'],
        ['/cadastro'],
        ['/recuperar-senha'],
        ['/redefinir-senha'],
        ['/confirmar-email'],
      ]
      await auditRoutes(origin, [
        ...[...publicPages, ...authPages].map(([route, capture]) => [
          visitor,
          route,
          capture,
        ]),
        [pending, '/aguardando-aprovacao'],
        [blocked, '/situacao-conta'],
        [student, '/estudante', 'painel-estudante'],
        [student, '/estudante/projetos'],
        [student, '/estudante/projetos/novo'],
        [student, `/estudante${path}`],
        [student, '/estudante/interesses'],
        [student, '/perfil'],
        [teacher, '/professor', 'painel-professor'],
        [teacher, '/professor/projetos'],
        [teacher, '/professor/avaliacoes'],
        [teacher, `/professor${path}`],
        [teacher, '/professor/comentarios'],
        [teacher, '/professor/propostas'],
        [teacher, '/professor/interesses'],
        [admin, '/admin', 'painel-administracao'],
        [admin, '/admin/projetos'],
        [admin, `/admin${path}`],
        [admin, '/admin/periodos', 'periodos'],
        [admin, '/admin/usuarios', 'usuarios'],
        [admin, '/admin/comentarios'],
        [admin, '/admin/propostas', 'moderacao-propostas'],
        [admin, '/admin/propostas/selecionar'],
        [admin, '/admin/interesses'],
        [admin, '/perfil'],
      ])
      await student.goto(`${origin}/estudante${path}`)
      await student.getByRole('button', { name: 'Abrir revisão' }).click()
      await student.waitForURL('**/editar')
      await auditRoutes(
        origin,
        [[student, `/estudante${path}/editar`, 'editor-projeto']],
        'auditoria-editor',
      )
    }
  },
)
