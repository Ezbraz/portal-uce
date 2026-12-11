import assert from 'node:assert/strict'
import { createServer as httpServer } from 'node:http'
import { test } from 'node:test'
import { chromium } from 'playwright-core'

const id = (value) =>
  `00000000-0000-4000-8000-${String(value).padStart(12, '0')}`
const discipline = { id: id(100), code: 'UCE-I', name: 'UCE I' }
const otherDiscipline = { id: id(101), code: 'UCE-II', name: 'UCE II' }
const olderTerm = { id: id(102), code: '2023.1' }
const newerTerm = { id: id(103), code: '2026.2' }
const professor = {
  professor_catalog_id: id(104),
  professor_name: 'Docente de teste',
}
const otherProfessor = {
  professor_catalog_id: id(105),
  professor_name: 'Outra docente de teste',
}

test(
  'catálogo público no Chromium com API isolada',
  {
    skip: !process.env.UCE_TEST_CHROME_PATH && 'Informe UCE_TEST_CHROME_PATH.',
    timeout: 90_000,
  },
  async (t) => {
    const catalog = Array.from({ length: 14 }, (_, i) => ({
      id: id(i + 1),
      version_id: id(i + 200),
      title: `Projeto aprovado ${i + 1}`,
      description: 'Descrição pública <script>alert(1)</script>',
      objectives: i === 0 ? 'formação comunitária' : 'Ensino',
      disciplines: i === 0 ? discipline : otherDiscipline,
      academic_terms: i === 0 ? olderTerm : newerTerm,
      ...(i === 0 ? professor : otherProfessor),
      student_names: ['Estudante de teste'],
    }))
    let empty = true
    let failure = false
    const requested = []
    const api = httpServer((request, response) => {
      const url = new URL(request.url, 'http://127.0.0.1')
      response.setHeader('Access-Control-Allow-Origin', '*')
      response.setHeader(
        'Access-Control-Allow-Headers',
        request.headers['access-control-request-headers'] ?? 'apikey',
      )
      response.setHeader('Access-Control-Expose-Headers', 'Content-Range')
      if (request.method === 'OPTIONS') return response.writeHead(204).end()
      requested.push(url)
      const send = (data, status = 200) =>
        response
          .writeHead(status, { 'Content-Type': 'application/json' })
          .end(JSON.stringify(data))
      switch (url.pathname) {
        case '/rest/v1/disciplines':
          return send([discipline, otherDiscipline])
        case '/rest/v1/academic_terms':
          return send([newerTerm, olderTerm])
        case '/rest/v1/published_project_professors':
          return send([professor, otherProfessor])
        case '/rest/v1/published_project_comments':
          response.setHeader('Content-Range', '*/0')
          return send([])
        case '/rest/v1/published_project_assets':
          return send([
            {
              id: id(300),
              kind: 'link',
              label: 'Material aprovado',
              external_url: 'https://example.invalid/approved',
            },
            {
              id: id(301),
              kind: 'link',
              label: 'Link inseguro',
              external_url: 'javascript:alert(1)',
            },
            {
              id: id(302),
              kind: 'document',
              label: 'Relatório publicado',
              storage_path: `${id(200)}/${id(302)}`,
            },
          ])
        case `/storage/v1/object/uce-project-materials/${id(200)}/${id(302)}`:
        case `/storage/v1/object/authenticated/uce-project-materials/${id(200)}/${id(302)}`:
          return response
            .writeHead(200, { 'Content-Type': 'application/pdf' })
            .end('%PDF-1.4')
        case '/rest/v1/published_projects': {
          if (failure)
            return send({ code: 'TEST', message: 'Simulated failure' }, 500)
          const eq = (key) => url.searchParams.get(key)?.slice(3)
          const matches = (key, value) => !eq(key) || eq(key) === value
          const terms = url.searchParams.getAll('search_text').map((value) => {
            assert.match(value, /^ilike\.%[\p{L}\p{N}]+%$/u)
            return value.slice(7, -1).toLowerCase()
          })
          const rows = (empty ? [] : catalog).filter(
            (row) =>
              matches('id', row.id) &&
              matches('professor_catalog_id', row.professor_catalog_id) &&
              matches('discipline_id', row.disciplines.id) &&
              matches('academic_term_id', row.academic_terms.id) &&
              terms.every((word) =>
                [
                  row.title,
                  row.description,
                  row.objectives,
                  row.disciplines.name,
                ]
                  .join(' ')
                  .toLowerCase()
                  .includes(word),
              ),
          )
          const offset = Number(url.searchParams.get('offset') ?? 0)
          const limit = Number(url.searchParams.get('limit') ?? rows.length)
          if (url.searchParams.get('order')?.startsWith('created_at.desc'))
            rows.reverse()
          response.setHeader(
            'Content-Range',
            rows.length
              ? `${offset}-${Math.min(rows.length, offset + limit) - 1}/${rows.length}`
              : '*/0',
          )
          return send(rows.slice(offset, offset + limit))
        }
        default:
          return send({ message: 'Endpoint outside public test surface' }, 404)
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
      'sb_publishable_portal_uce_catalog_fixture'
    const { createServer } = await import('vite')
    const app = await createServer({
      mode: 'test',
      server: { host: '127.0.0.1', port: 0 },
    })
    await app.listen()
    t.after(() => app.close())
    const origin = `http://127.0.0.1:${app.httpServer.address().port}`
    const browser = await chromium.launch({
      executablePath: process.env.UCE_TEST_CHROME_PATH,
    })
    t.after(() => browser.close())
    const page = await browser.newPage()
    await page.route('**/*', (route) =>
      [origin, apiOrigin].includes(new URL(route.request().url()).origin)
        ? route.continue()
        : route.abort(),
    )
    const headings = page
      .getByRole('list', { name: 'Projetos publicados' })
      .getByRole('heading')
    await page.goto(origin)
    await page.getByText('Ainda não há projetos publicados').waitFor()
    await page
      .getByRole('link', { name: 'UCE I Ver projetos', exact: true })
      .click()
    await page.getByText('Nenhum projeto encontrado').waitFor()
    await page.getByRole('button', { name: 'Limpar filtros' }).click()
    empty = false
    await page.reload()
    await page.getByText('14 projetos encontrados').waitFor()
    assert.equal(
      await headings
        .first()
        .textContent()
        .then((text) => text.trim()),
      'Projeto aprovado 14',
    )
    assert.equal(await headings.count(), 12)
    await page.getByRole('button', { name: 'Próxima' }).click()
    await page.getByText('Página 2 de 2').waitFor()
    assert.equal(await headings.count(), 2)
    await page
      .getByLabel('Disciplina', { exact: true })
      .selectOption(discipline.id)
    await page.getByText('1 projeto encontrado', { exact: true }).waitFor()
    await page
      .getByLabel('Professor responsável')
      .selectOption(professor.professor_catalog_id)
    await page.waitForURL(
      (url) =>
        url.searchParams.get('professor') === professor.professor_catalog_id,
    )
    await page.getByLabel('Período letivo').selectOption(olderTerm.id)
    await page.waitForURL(
      (url) => url.searchParams.get('periodo') === olderTerm.id,
    )
    await page
      .getByRole('searchbox', { name: 'Buscar projetos' })
      .fill('formação, (comunitária)*')
    const searchResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).searchParams.getAll('search_text').length === 2,
    )
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await searchResponse
    await page.waitForURL(
      (url) => url.searchParams.has('q') && url.searchParams.has('periodo'),
    )
    await page.getByText('1 projeto encontrado', { exact: true }).waitFor()
    assert.ok(
      requested.some(
        ({ searchParams }) =>
          searchParams.getAll('search_text').length === 2 &&
          searchParams.has('academic_term_id') &&
          searchParams.has('professor_catalog_id') &&
          searchParams.has('discipline_id'),
      ),
    )
    await page.reload()
    await page.getByText('1 projeto encontrado', { exact: true }).waitFor()
    await headings.first().getByRole('link').click()
    await page.getByRole('heading', { name: 'Projeto aprovado 1' }).waitFor()
    await page.getByText('Estudante de teste').waitFor()
    await page.getByText('2023.1').waitFor()
    await page.getByRole('link', { name: 'Material aprovado' }).waitFor()
    assert.equal(await page.getByText('Link inseguro').count(), 0)
    assert.ok(
      requested.some(
        ({ pathname, searchParams }) =>
          pathname.endsWith('published_project_assets') &&
          searchParams.get('version_id') === `eq.${id(200)}`,
      ),
    )
    const download = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Relatório publicado' }).click()
    assert.equal(
      (await download).suggestedFilename(),
      'Relatório publicado.pdf',
    )
    for (const width of [375, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 860 })
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
    }
    for (const missing of [id(999), id(998), 'invalid']) {
      await page.goto(`${origin}/projetos/${missing}`)
      await page
        .getByRole('heading', { name: 'Projeto indisponível' })
        .waitFor()
    }
    failure = true
    await page.goto(`${origin}/projetos`)
    await page.getByText('Catálogo indisponível').waitFor()
    failure = false
    await page.getByRole('button', { name: 'Tentar novamente' }).click()
    await page.getByText('14 projetos encontrados').waitFor()
    assert.ok(
      requested.every(
        ({ pathname }) =>
          !/\/rest\/v1\/(projects|profiles|project_versions|project_assets)$/.test(
            pathname,
          ),
      ),
    )
  },
)
