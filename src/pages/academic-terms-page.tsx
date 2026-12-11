import { useWorkflowAction } from '@/features/projects/use-workflow-action'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Breadcrumbs } from '@/components/breadcrumbs'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { AuthInput } from '@/features/auth/auth-input'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { termSchema } from '@/features/projects/workflow-schemas'
import {
  WorkflowError,
  WorkspaceSection,
} from '@/features/projects/workflow-ui'
import { listTerms, saveTerm, type Term } from '@/features/projects/workspace'

function TermForm({ term, onSaved }: { term?: Term; onSaved: () => void }) {
  const action = useWorkflowAction()
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(termSchema),
    defaultValues: {
      code: term?.code ?? '',
      start: term?.starts_on ?? '',
      end: term?.ends_on ?? '',
    },
  })
  return (
    <form
      noValidate
      onSubmit={handleSubmit((values) =>
        action.run(async () => {
          await saveTerm({
            term_code: values.code,
            term_start: values.start,
            term_end: values.end,
            target_term_id: term?.id,
          })
          if (!term) reset()
          onSaved()
        }),
      )}
    >
      <fieldset disabled={action.busy} className="grid gap-4">
        <AuthInput
          label="Código"
          error={errors.code?.message}
          {...register('code')}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <AuthInput
            label="Início"
            type="date"
            error={errors.start?.message}
            {...register('start')}
          />
          <AuthInput
            label="Término"
            type="date"
            error={errors.end?.message}
            {...register('end')}
          />
        </div>
        <Button type="submit" className="h-11 w-fit px-4">
          {action.busy
            ? 'Salvando…'
            : term
              ? 'Salvar alterações'
              : 'Cadastrar período'}
        </Button>
      </fieldset>
      <WorkflowError error={action.error} />
    </form>
  )
}

export function AcademicTermsPage() {
  const { result, retry } = useCatalogQuery(listTerms)
  const [notice, setNotice] = useState('')
  function saved(message: string) {
    setNotice(message)
    retry()
  }
  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Administração', to: '/admin' },
          { label: 'Períodos letivos' },
        ]}
      />
      <div className="grid max-w-3xl gap-6">
        <PageHeader
          title="Períodos letivos"
          description="Cadastre e atualize os períodos informados pela coordenação."
        />
        {notice && (
          <p role="status" className="rounded-lg bg-blue-soft p-3 text-primary">
            {notice}
          </p>
        )}
        <WorkspaceSection title="Novo período">
          <TermForm onSaved={() => saved('Período cadastrado.')} />
        </WorkspaceSection>
        {result.status === 'loading' ? (
          <LoadingState label="Carregando períodos…" />
        ) : result.status === 'error' ? (
          <ErrorState
            title="Períodos indisponíveis"
            description="Tente carregar os períodos novamente."
            onRetry={retry}
          />
        ) : !result.data.length ? (
          <EmptyState
            title="Nenhum período cadastrado"
            description="Use o formulário para cadastrar um período informado pela coordenação."
          />
        ) : (
          <ul className="grid gap-3">
            {result.data.map((term) => (
              <li key={term.id} className="rounded-lg border bg-card p-4">
                <details>
                  <summary className="cursor-pointer font-semibold text-primary">
                    {term.code} · {term.starts_on} a {term.ends_on}
                  </summary>
                  <div className="mt-4">
                    <TermForm
                      key={`${term.code}:${term.starts_on}:${term.ends_on}`}
                      term={term}
                      onSaved={() => saved('Período atualizado.')}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}
