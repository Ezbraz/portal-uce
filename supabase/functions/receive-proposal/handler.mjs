import { IngressError, publicIngress } from '../_shared/public-ingress.mjs'

const kinds = new Set(['topic_suggestion', 'project_service_request'])
const fields = new Set([
  'kind',
  'title',
  'description',
  'contactName',
  'contactEmail',
  'website',
])
const invalid = () => new IngressError(400, 'invalid_fields')
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u

function textField(value, max, { optional = false, multiline = false } = {}) {
  if (typeof value !== 'string') throw invalid()
  const clean = value.trim()
  const checked = multiline ? clean.replace(/[\n\r\t]/g, '') : clean
  if (
    (!optional && !clean) ||
    [...clean].length > max ||
    /[\p{Cc}\p{Cs}]/u.test(checked) ||
    (!multiline && /[\p{Zl}\p{Zp}]/u.test(checked))
  )
    throw invalid()
  return clean || null
}

export function receiveProposal({ origins, rpc }) {
  return publicIngress({
    origins,
    // An astral code point may be represented by two 6-byte JSON escapes.
    maxBytes: 160 * 1024,
    async accept(input) {
      if (
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).some((key) => !fields.has(key))
      )
        throw invalid()
      const {
        kind,
        title,
        description,
        contactName = '',
        contactEmail = '',
        website = '',
      } = input
      if (!kinds.has(kind) || website !== '') throw invalid()
      const name = textField(contactName, 120, { optional: true })
      const email = textField(contactEmail, 254, { optional: true })
      if (email && !emailPattern.test(email)) throw invalid()
      return rpc('ingest_public_proposal', {
        proposal_type: kind,
        proposal_title: textField(title, 200),
        proposal_description: textField(description, 12000, {
          multiline: true,
        }),
        ...(name ? { visitor_name: name } : {}),
        ...(email ? { visitor_email: email } : {}),
      })
    },
  })
}
