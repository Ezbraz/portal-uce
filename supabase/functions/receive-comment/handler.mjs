import { IngressError, publicIngress } from '../_shared/public-ingress.mjs'

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
const invalid = () => new IngressError(400, 'invalid_fields')

export function receiveComment({ origins, rpc }) {
  return publicIngress({
    origins,
    async accept(input) {
      if (
        !input ||
        typeof input !== 'object' ||
        Array.isArray(input) ||
        Object.keys(input).some(
          (key) => !['projectId', 'name', 'comment', 'website'].includes(key),
        )
      )
        throw invalid()
      const { projectId, name, comment, website = '' } = input
      if (
        typeof projectId !== 'string' ||
        !uuid.test(projectId) ||
        typeof name !== 'string' ||
        typeof comment !== 'string' ||
        typeof website !== 'string'
      )
        throw invalid()
      const author = name.trim()
      const body = comment.trim()
      if (
        !author ||
        !body ||
        [...author].length > 120 ||
        [...body].length > 4000 ||
        /[\p{Cc}\p{Cs}\p{Zl}\p{Zp}]/u.test(author) ||
        /[\p{Cs}]/u.test(body) ||
        /\p{Cc}/u.test(body.replace(/[\n\r\t]/g, ''))
      )
        throw invalid()
      if (website.trim()) throw invalid()
      return rpc('ingest_public_comment', {
        target_project_id: projectId,
        visitor_name: author,
        comment_text: body,
      })
    },
  })
}
