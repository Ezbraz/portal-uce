export const pngFixture = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAYAAADED76LAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAASSURBVChTY2AgDvz/jy4yvAAAvlgB/3ahs8kAAAAASUVORK5CYII=',
  'base64',
)

export const jpegFixture = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAMCAgMCAgMDAwMEAwMEBQgFBQQEBQoHBwYIDAoMDAsKCwsNDhIQDQ4RDgsLEBYQERMUFRUVDA8XGBYUGBIUFRT/2wBDAQMEBAUEBQkFBQkUDQsNFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBQUFBT/wAARCAAIAAgDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD8q2YucnHQDgYoooptuTbbu2B//9k=',
  'base64',
)

export function pdfFixture(size) {
  let content = '%PDF-1.4\n'
  const offsets = [0]
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 70 70] /Contents 4 0 R >>',
    '<< /Length 0 >>\nstream\nendstream',
  ]
  objects.forEach((object, index) => {
    offsets.push(content.length)
    content += `${index + 1} 0 obj\n${object}\nendobj\n`
  })
  const table =
    'xref\n0 5\n0000000000 65535 f \n' +
    offsets
      .slice(1)
      .map((value) => `${String(value).padStart(10, '0')} 00000 n \n`)
      .join('') +
    'trailer\n<< /Root 1 0 R /Size 5 >>\n'
  const footer = (xref) => `startxref\n${xref}\n%%EOF\n`
  if (!size) return Buffer.from(content + table + footer(content.length))
  // Bounded ASCII lines preserve the PDF comment grammar while padding the fixture.
  const padding = size - content.length - table.length - footer(size).length
  const line = '%' + ' '.repeat(76) + '\n'
  const remainder = padding % line.length
  const comments =
    line.repeat(Math.floor(padding / line.length)) +
    (remainder > 1
      ? '%' + ' '.repeat(remainder - 2) + '\n'
      : '\n'.repeat(remainder))
  return Buffer.from(
    content + comments + table + footer(content.length + comments.length),
  )
}
