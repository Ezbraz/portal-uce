import { readFile, readdir } from 'node:fs/promises'
import { join } from 'node:path'

const root = 'dist'
const files = (
  await readdir(root, { recursive: true, withFileTypes: true })
).filter(
  (entry) => entry.isFile() && /\.(?:html|js|json|map|css)$/i.test(entry.name),
)
const restricted = [
  /\bsb_secret_[A-Za-z0-9_-]{10,}\b/,
  /-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/,
  /\bpostgres(?:ql)?:\/\/[^\s"'@:]+:[^\s"'@]+@/i,
  /https?:\/\/[^\s"'\x60/:@]+:[^\s"'\x60/@]+@/i,
]

function hasServiceJwt(body) {
  for (const [, payload] of body.matchAll(
    /\beyJ[A-Za-z0-9_-]{5,}\.([A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}\b/g,
  )) {
    try {
      if (
        JSON.parse(Buffer.from(payload, 'base64url').toString()).role ===
        'service_role'
      )
        return true
    } catch {
      // A coincidental Base64-looking string is not a JSON JWT.
    }
  }
  return false
}

if (
  !files.some((entry) => entry.name === 'index.html') ||
  !files.some((entry) => entry.name.endsWith('.js'))
)
  throw new Error('Execute o build antes de verificar os artefatos.')

let findings = 0
for (const entry of files) {
  const body = await readFile(join(entry.parentPath, entry.name), 'utf8')
  if (restricted.some((pattern) => pattern.test(body)) || hasServiceJwt(body))
    findings++
}
if (findings)
  throw new Error(
    `Padrões de credenciais privilegiadas encontrados em ${findings} artefato(s). Valores omitidos.`,
  )
console.log(
  `Nenhum padrão de credencial privilegiada identificado em ${files.length} artefatos textuais.`,
)
