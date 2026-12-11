import { zodResolver } from '@hookform/resolvers/zod'
import { useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { FormField } from '@/components/form-field'
import {
  AuthInput,
  FormMessage,
  SubmitButton,
} from '@/features/auth/auth-input'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { CommentPagination, CommentText } from './comment-ui'
import { listPublicComments, sendComment } from './comments'

const schema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Informe seu nome.')
    .max(120, 'Use até 120 caracteres.'),
  comment: z
    .string()
    .trim()
    .min(1, 'Escreva um comentário.')
    .max(4000, 'Use até 4000 caracteres.'),
  website: z.string().max(0),
})
const defaults = { name: '', comment: '', website: '' }

export function PublicComments({ projectId }: { projectId: string }) {
  const [page, setPage] = useState(1)
  const query = useCallback(
    (signal: AbortSignal) => listPublicComments(projectId, page, signal),
    [projectId, page],
  )
  const { result, retry } = useCatalogQuery(query)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: defaults })
  const [feedback, setFeedback] = useState<{ error?: string; notice?: string }>(
    {},
  )
  return (
    <section aria-labelledby="comentarios" className="grid gap-4 border-t pt-5">
      <h2 id="comentarios" className="text-xl font-semibold text-primary">
        Comentários
      </h2>
      {result.status === 'loading' ? (
        <LoadingState label="Carregando comentários…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Comentários indisponíveis"
          description="Tente carregar os comentários novamente."
          onRetry={retry}
        />
      ) : (
        <>
          {result.data.items.length ? (
            <ul className="grid gap-3">
              {result.data.items.map((item) => (
                <li key={item.id} className="rounded-xl border bg-card p-4">
                  <CommentText
                    name={item.author_name}
                    text={item.body}
                    date={item.created_at}
                  />
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="Nenhum comentário publicado"
              description="Os comentários aparecem aqui depois de aprovados."
            />
          )}
          <CommentPagination
            page={page}
            total={result.data.total}
            onPage={setPage}
          />
        </>
      )}
      <form
        noValidate
        className="grid max-w-2xl gap-4 rounded-xl border bg-card p-5"
        onSubmit={handleSubmit(async (fields) => {
          setFeedback({})
          try {
            const error = await sendComment(projectId, fields)
            if (error) setFeedback({ error })
            else {
              reset()
              setFeedback({
                notice:
                  'Comentário recebido. Ele será analisado antes da publicação.',
              })
            }
          } catch {
            setFeedback({
              error:
                'Não foi possível confirmar o envio. Verifique sua conexão antes de tentar novamente.',
            })
          }
        })}
      >
        <h3 className="font-semibold text-primary">Enviar comentário</h3>
        <p className="text-sm text-muted-foreground">
          Seu nome e comentário serão analisados antes de aparecer no projeto.
          Evite enviar dados de contato.
        </p>
        <AuthInput
          label="Seu nome"
          autoComplete="name"
          maxLength={120}
          error={errors.name?.message}
          {...register('name')}
        />
        <FormField label="Comentário" required error={errors.comment?.message}>
          {(props) => (
            <textarea
              {...props}
              {...register('comment')}
              required
              maxLength={4000}
              rows={4}
              className="rounded-lg border border-input bg-card p-3 text-sm"
            />
          )}
        </FormField>
        <input type="hidden" {...register('website')} />
        <FormMessage {...feedback} />
        <SubmitButton busy={isSubmitting}>Enviar comentário</SubmitButton>
      </form>
    </section>
  )
}
