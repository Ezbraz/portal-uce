import { useWorkflowAction } from './use-workflow-action'
import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { AuthInput, FormMessage } from '@/features/auth/auth-input'
import { useConfirmation } from '@/hooks/use-confirmation'
import { draftSchema, type Draft } from './workflow-schemas'
import { ProjectAssetEditor } from './project-asset-editor'
import { saveProjectWork, type Version, type Workspace } from './workspace'
import { WorkspaceSection } from './workflow-ui'

const labels = {
  title: 'Título',
  description: 'Descrição',
  objectives: 'Objetivos',
  target_audience: 'Público-alvo',
  activities: 'Atividades',
  methodology: 'Metodologia',
  results: 'Resultados e impactos',
  partners: 'Parceiros',
  project_stage: 'Situação do projeto',
  starts_on: 'Início',
  ends_on: 'Conclusão',
} satisfies Record<keyof Draft, string>

function initial(version: Version): Draft {
  return {
    title: version.title ?? '',
    description: version.description ?? '',
    objectives: version.objectives ?? '',
    target_audience: version.target_audience ?? '',
    activities: version.activities ?? '',
    methodology: version.methodology ?? '',
    results: version.results ?? '',
    partners: version.partners ?? '',
    project_stage: version.project_stage ?? '',
    starts_on: version.starts_on ?? '',
    ends_on: version.ends_on ?? '',
  }
}

export function ProjectEditor({
  workspace,
  version,
}: {
  workspace: Workspace
  version: Version
}) {
  const { project, team } = workspace
  const [updatedAt, setUpdatedAt] = useState(version.updated_at)
  const [notice, setNotice] = useState('')
  const [validation, setValidation] = useState('')
  const [materialsBusy, setMaterialsBusy] = useState(false)
  const navigate = useNavigate()
  const { busy, error, run } = useWorkflowAction()
  const confirmation = useConfirmation()
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    reset,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(draftSchema),
    defaultValues: initial(version),
  })
  const submit = (send: boolean) =>
    handleSubmit(async (data) => {
      if (materialsBusy) return
      setNotice('')
      setValidation('')
      if (send) {
        const required = (
          ['title', 'description', 'objectives'] as const
        ).filter((field) => !data[field])
        for (const field of required)
          setError(field, { message: 'Preencha este campo antes de enviar.' })
        if (required.length) {
          setFocus(required[0])
          return
        }
        if (
          !project.discipline_id ||
          !project.academic_term_id ||
          !team.some(
            (person) => person.role === 'professor' && person.approved,
          ) ||
          !team.some((person) => person.role === 'student' && person.approved)
        ) {
          setValidation(
            'Confira disciplina, período, orientador aprovado e pelo menos um estudante aprovado antes do envio.',
          )
          return
        }
        if (
          !(await confirmation.confirm({
            title: 'Enviar versão para avaliação',
            description:
              'O orientador receberá o conteúdo e os materiais. Você poderá editar novamente se forem solicitados ajustes.',
            action: 'Confirmar envio',
          }))
        )
          return
      }

      await run(async () => {
        const timestamp = await saveProjectWork({
          target_project_id: project.id,
          target_version_id: version.id,
          expected_updated_at: updatedAt,
          new_title: data.title,
          new_description: data.description,
          new_objectives: data.objectives,
          new_methodology: data.methodology,
          new_results: data.results,
          new_target_audience: data.target_audience,
          new_activities: data.activities,
          new_partners: data.partners,
          new_project_stage: data.project_stage,
          new_starts_on: data.starts_on || undefined,
          new_ends_on: data.ends_on || undefined,
          submit_for_review: send,
        })
        if (send)
          navigate(`/estudante/projetos/${project.id}`, {
            replace: true,
            state: { notice: 'Projeto enviado para avaliação.' },
          })
        else {
          setUpdatedAt(timestamp)
          reset(data)
          setNotice('Rascunho salvo.')
        }
      })
    })
  function field(name: keyof Draft, multiline = false) {
    return multiline ? (
      <FormField label={labels[name]} error={errors[name]?.message}>
        {(props) => (
          <textarea
            {...register(name)}
            {...props}
            rows={4}
            className="w-full rounded-lg border border-input bg-card p-3 text-sm"
          />
        )}
      </FormField>
    ) : (
      <AuthInput
        label={labels[name]}
        type={name === 'starts_on' || name === 'ends_on' ? 'date' : 'text'}
        required={false}
        error={errors[name]?.message}
        {...register(name)}
      />
    )
  }
  return (
    <div className="grid gap-6">
      <WorkspaceSection title="Identificação acadêmica">
        <p className="text-sm text-muted-foreground">
          {project.disciplines?.name} · {project.academic_terms?.code} ·{' '}
          {team.find((person) => person.role === 'professor')?.display_name}
        </p>
        <p className="text-sm text-muted-foreground">
          Equipe:{' '}
          {team
            .filter((person) => person.role === 'student')
            .map((person) => person.display_name)
            .join(', ') || 'Sem participantes'}
          . O orientador ou a administração gerencia os vínculos.
        </p>
      </WorkspaceSection>
      {version.review_notes && (
        <WorkspaceSection title="Parecer do professor">
          <p className="whitespace-pre-wrap wrap-anywhere">
            {version.review_notes}
          </p>
        </WorkspaceSection>
      )}
      <form noValidate className="grid gap-6" onSubmit={submit(false)}>
        <fieldset
          disabled={busy || materialsBusy}
          className="grid min-w-0 gap-6"
        >
          <WorkspaceSection title="Descrição e objetivos">
            <p className="text-sm text-muted-foreground">
              Título, descrição e objetivos são obrigatórios no envio para
              avaliação.
            </p>
            {field('title')}
            {field('description', true)}
            {field('objectives', true)}
            {field('target_audience')}
          </WorkspaceSection>
          <WorkspaceSection title="Atividades e resultados">
            {field('activities', true)}
            {field('methodology', true)}
            {field('results', true)}
            {field('partners')}
            {field('project_stage')}
            <div className="grid gap-4 sm:grid-cols-2">
              {field('starts_on')}
              {field('ends_on')}
            </div>
          </WorkspaceSection>
          <div className="flex flex-wrap gap-3">
            <Button type="submit" variant="outline" className="h-11 px-4">
              Salvar rascunho
            </Button>
            <Button
              type="button"
              className="h-11 px-4"
              onClick={() => void submit(true)()}
            >
              Enviar para avaliação
            </Button>
          </div>
        </fieldset>
        <FormMessage error={validation || error} notice={notice} />
        {error && (
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            onClick={() => {
              if (
                !isDirty ||
                window.confirm(
                  'Recarregar o projeto e descartar alterações locais?',
                )
              )
                navigate(0)
            }}
          >
            Recarregar projeto
          </Button>
        )}
      </form>
      <ProjectAssetEditor
        workspace={workspace}
        version={version}
        disabled={busy}
        onBusyChange={setMaterialsBusy}
      />
      {confirmation.dialog}
      <Link
        to={`/estudante/projetos/${project.id}`}
        className="w-fit font-semibold text-secondary underline"
      >
        Voltar ao projeto
      </Link>
    </div>
  )
}
