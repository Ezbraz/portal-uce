import { z } from 'zod'

const text = (max: number) =>
  z.string().trim().max(max, `Use até ${max} caracteres.`)
const uuid = z.uuid('Selecione um registro válido.')
const date = z.iso.date('Informe uma data válida.')
export const createProjectSchema = z.object({
  discipline: uuid,
  term: uuid,
  professor: uuid,
})
export const draftSchema = z
  .object({
    title: text(200),
    description: text(20000),
    objectives: text(12000),
    methodology: text(16000),
    results: text(16000),
    target_audience: text(4000),
    activities: text(16000),
    partners: text(4000),
    project_stage: text(120),
    starts_on: z.union([date, z.literal('')]),
    ends_on: z.union([date, z.literal('')]),
  })
  .refine(
    (data) =>
      !data.starts_on || !data.ends_on || data.starts_on <= data.ends_on,
    {
      path: ['ends_on'],
      message: 'A conclusão deve ser igual ou posterior ao início.',
    },
  )
export type Draft = z.infer<typeof draftSchema>
export const termSchema = z
  .object({
    code: text(24).min(1, 'Informe o código.'),
    start: date,
    end: date,
  })
  .refine(({ start, end }) => start <= end, {
    path: ['end'],
    message: 'O término deve ser igual ou posterior ao início.',
  })
export const linkSchema = z.object({
  label: text(160).min(1, 'Informe um rótulo.'),
  url: text(2048).refine((value) => {
    try {
      const url = new URL(value)
      return (
        /^https:\/\//i.test(value) &&
        url.protocol === 'https:' &&
        !url.username &&
        !url.password &&
        !/\s/.test(value)
      )
    } catch {
      return false
    }
  }, 'Informe uma URL HTTPS válida, sem credenciais.'),
})
