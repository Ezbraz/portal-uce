import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import axe from 'axe-core'

const widths = [375, 768, 1024, 1440]
const tags = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22a', 'wcag22aa']
const artifactDir = 'coverage/ui-review'

async function checkAxe(page) {
  if (!(await page.evaluate(() => Boolean(globalThis.axe))))
    await page.addScriptTag({ content: axe.source })
  return page.evaluate(async (runOnly) => {
    const result = await globalThis.axe.run({
      runOnly: { type: 'tag', values: runOnly },
    })
    return {
      passed: result.passes.length,
      manual: result.incomplete.map(({ id }) => id),
      violations: result.violations.map(({ id, nodes }) => ({
        id,
        nodes: nodes.map(({ target, failureSummary }) => ({
          target,
          failureSummary,
        })),
      })),
    }
  }, tags)
}

async function metrics(page) {
  return page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    content: document.documentElement.scrollWidth,
  }))
}

export async function auditDialog(page, name) {
  const previous = page.viewportSize()
  await mkdir(artifactDir, { recursive: true })
  const findings = []
  try {
    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      const sizing = await metrics(page)
      const dialog = await page.getByRole('alertdialog').boundingBox()
      const axeResult = width === 375 ? await checkAxe(page) : null
      findings.push({ width, sizing, dialog, axe: axeResult })
    }
    await page.setViewportSize({ width: 375, height: 900 })
    await page.screenshot({ path: join(artifactDir, `${name}-375.png`) })
  } finally {
    if (previous) await page.setViewportSize(previous)
  }
  await writeFile(
    join(artifactDir, `${name}.json`),
    JSON.stringify(findings, null, 2),
  )
  assert.deepEqual(
    findings.filter(
      ({ sizing, width, dialog, axe }) =>
        sizing.content > sizing.width ||
        !dialog ||
        dialog.x < 0 ||
        dialog.x + dialog.width > width ||
        axe?.violations.length,
    ),
    [],
  )
}

export async function auditRoutes(origin, routes, name = 'auditoria') {
  await mkdir(artifactDir, { recursive: true })
  const findings = []
  const issues = []
  for (const [page, path, capture] of routes) {
    const errors = []
    const onError = (error) => errors.push(error.message)
    const onConsole = (message) => {
      if (message.type() === 'error') errors.push(message.text())
    }
    page.on('pageerror', onError)
    page.on('console', onConsole)
    try {
      await page.setViewportSize({ width: 1440, height: 900 })
      await page.goto(new URL(path, origin).href)
      await page.getByRole('main').waitFor()
      await page
        .locator('main [role="status"]')
        .filter({ hasText: /Carregando|Consultando|Verificando/ })
        .first()
        .waitFor({ state: 'hidden' })
      await page.evaluate(() => document.fonts.ready)
      const report = {
        path,
        landed: new URL(page.url()).pathname,
        errors,
        viewports: [],
      }
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 })
        if (
          width === 375 &&
          (capture === 'inicio' || capture === 'painel-administracao')
        ) {
          await page.emulateMedia({ reducedMotion: 'reduce' })
          const trigger = page.getByRole('button', { name: 'Abrir menu' })
          await trigger.focus()
          await page.keyboard.press('Enter')
          const menu = page.getByRole('dialog')
          await menu.getByRole('navigation').waitFor()
          const duration = await menu.evaluate((node) =>
            Number.parseFloat(
              globalThis.getComputedStyle(node).animationDuration,
            ),
          )
          assert.ok(duration < 0.01)
          await page.keyboard.press('Tab')
          assert.equal(
            await menu.evaluate((node) =>
              node.contains(node.ownerDocument.activeElement),
            ),
            true,
          )
          await page.keyboard.press('Escape')
          await menu.waitFor({ state: 'hidden' })
          assert.equal(
            await trigger.evaluate(
              (node) => node === node.ownerDocument.activeElement,
            ),
            true,
          )
        }
        await page.emulateMedia({ reducedMotion: null })
        const sizing = await metrics(page)
        const axeResult =
          width === 1440 || (capture && width === 375)
            ? await checkAxe(page)
            : null
        if (capture && (width === 375 || width === 1440))
          await page.screenshot({
            path: join(artifactDir, `${capture}-${width}.png`),
            fullPage: true,
          })
        report.viewports.push({ width, sizing, axe: axeResult })
        if (sizing.content > sizing.width || axeResult?.violations.length)
          issues.push({
            path,
            width,
            sizing,
            violations: axeResult?.violations,
          })
      }
      if (errors.length) issues.push({ path, errors })
      findings.push(report)
    } finally {
      page.off('pageerror', onError)
      page.off('console', onConsole)
    }
  }
  await writeFile(
    join(artifactDir, `${name}.json`),
    JSON.stringify(findings, null, 2),
  )
  assert.deepEqual(issues, [])
}
