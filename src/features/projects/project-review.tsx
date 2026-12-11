import { useWorkflowAction } from './use-workflow-action'
import { useState, type FormEvent } from 'react'
import { FormField } from '@/components/form-field'
import { Button } from '@/components/ui/button'
import { AuthInput } from '@/features/auth/auth-input'
import { catalogId } from './catalog'
import { useCatalogQuery } from './use-catalog-query'
import {
  assignProfessor,
  listProfessors,
  reviewVersion,
  setProjectMember,
  type Workspace,
} from './workspace'
import { Choice, WorkflowError, WorkspaceSection } from './workflow-ui'

type Controls = { workspace: Workspace; onChange: (message: string) => void }

export function ReviewPanel({ workspace, onChange }: Controls) {
  const version = workspace.working
  const [notes, setNotes] = useState('')
  const [validation, setValidation] = useState('')
  const action = useWorkflowAction()
  if (version?.status !== 'in_review' || !version.review_token) return null
  const token = version.review_token
  const versionId = version.id
  function decision(approve: boolean) {
    setValidation('')
    if (!approve && !notes.trim()) {
      setValidation('Informe a justificativa dos ajustes solicitados.')
      return
    }
    if (
      !window.confirm(
        approve
          ? 'Aprovar e publicar esta versão no catálogo público?'
          : 'Enviar o parecer e devolver a versão aos estudantes?',
      )
    )
      return
    void action.run(async () => {
      await reviewVersion({
        target_project_id: workspace.project.id,
        target_version_id: versionId,
        submission_token: token,
        approve,
        notes: approve ? undefined : notes.trim(),
      })
      onChange(
        approve
          ? 'Versão aprovada e publicada.'
          : 'Parecer enviado. Ajustes solicitados.',
      )
    })
  }
  return (
    <WorkspaceSection title="Avaliação da versão enviada">
      <FormField label="Justificativa dos ajustes" error={validation}>
        {(props) => (
          <textarea
            {...props}
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
            rows={4}
            maxLength={4000}
            className="w-full rounded-lg border border-input bg-card p-3 text-sm"
            disabled={action.busy}
          />
        )}
      </FormField>
      <div className="flex flex-wrap gap-3">
        <Button
          type="button"
          disabled={action.busy}
          variant="outline"
          className="h-11"
          onClick={() => decision(false)}
        >
          Solicitar ajustes
        </Button>
        <Button
          type="button"
          disabled={action.busy}
          className="h-11"
          onClick={() => decision(true)}
        >
          Aprovar e publicar
        </Button>
      </div>
      <WorkflowError error={action.error} />
    </WorkspaceSection>
  )
}

export function TeamPanel({
  workspace,
  onChange,
  canManage = false,
}: Controls & { canManage?: boolean }) {
  const [id, setId] = useState('')
  const [canEdit, setCanEdit] = useState(false)
  const [validation, setValidation] = useState('')
  const action = useWorkflowAction()
  const locked = workspace.working?.status === 'in_review'
  const students = workspace.team.filter(({ role }) => role === 'student')
  function change(memberId: string, edit: boolean, remove = false) {
    if (
      remove &&
      !window.confirm('Remover este participante da equipe em trabalho?')
    )
      return
    void action.run(async () => {
      await setProjectMember({
        target_project_id: workspace.project.id,
        target_profile_id: memberId,
        allow_edit: edit,
        remove_member: remove,
      })
      onChange(remove ? 'Participante removido.' : 'Equipe atualizada.')
    })
  }
  function add(event: FormEvent) {
    event.preventDefault()
    setValidation('')
    const memberId = catalogId(id.trim())
    if (!memberId) {
      setValidation('Informe o identificador UUID de um estudante aprovado.')
      return
    }
    change(memberId, canEdit)
  }
  return (
    <WorkspaceSection title="Equipe">
      <ul className="grid gap-3">
        {students.map((member) => (
          <li
            key={member.profile_id}
            className="flex flex-wrap items-center justify-between gap-2 border-b pb-3"
          >
            <p className="wrap-anywhere">
              {member.display_name}{' '}
              <span className="text-sm text-muted-foreground">
                · {member.can_edit ? 'Pode editar' : 'Consulta'}
                {member.approved ? '' : ' · Conta indisponível'}
              </span>
            </p>
            {canManage &&
              !locked &&
              member.profile_id !== workspace.project.created_by && (
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={action.busy || !member.approved}
                    onClick={() => change(member.profile_id, !member.can_edit)}
                  >
                    {member.can_edit ? 'Retirar edição' : 'Permitir edição'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    disabled={action.busy}
                    onClick={() => change(member.profile_id, false, true)}
                  >
                    Remover
                  </Button>
                </div>
              )}
          </li>
        ))}
      </ul>
      {canManage &&
        (locked ? (
          <p className="text-sm text-muted-foreground">
            A equipe fica bloqueada durante a avaliação.
          </p>
        ) : (
          <form noValidate className="grid gap-3" onSubmit={add}>
            <AuthInput
              label="Identificador do estudante"
              description="Use o UUID que a administração fornece após confirmar a conta."
              value={id}
              onChange={(event) => setId(event.target.value)}
              error={validation}
              disabled={action.busy}
            />
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={canEdit}
                onChange={(event) => setCanEdit(event.target.checked)}
                disabled={action.busy}
              />{' '}
              Permitir edição
            </label>
            <Button
              type="submit"
              variant="outline"
              disabled={action.busy}
              className="h-11 w-fit"
            >
              Vincular estudante
            </Button>
          </form>
        ))}
      <WorkflowError error={action.error} />
    </WorkspaceSection>
  )
}

export function ProfessorAssignment({ workspace, onChange }: Controls) {
  const reference = useCatalogQuery(listProfessors)
  const [id, setId] = useState('')
  const action = useWorkflowAction()
  return (
    <WorkspaceSection title="Orientador responsável">
      {reference.result.status === 'loading' && (
        <p role="status">Carregando orientadores…</p>
      )}
      {reference.result.status === 'error' && (
        <Button type="button" variant="outline" onClick={reference.retry}>
          Tentar carregar orientadores
        </Button>
      )}
      {reference.result.status === 'ready' && (
        <form
          className="grid gap-3"
          onSubmit={(event) => {
            event.preventDefault()
            if (
              !id ||
              !window.confirm('Reatribuir a responsabilidade por este projeto?')
            )
              return
            void action.run(async () => {
              await assignProfessor({
                target_project_id: workspace.project.id,
                professor_id: id,
              })
              onChange('Orientador responsável atualizado.')
            })
          }}
        >
          <Choice
            label="Novo orientador"
            value={id}
            onChange={(event) => setId(event.target.value)}
            disabled={action.busy}
          >
            <option value="">Selecione um professor</option>
            {reference.result.data
              .filter(
                (person) =>
                  person.id &&
                  person.id !== workspace.project.responsible_professor_id,
              )
              .map((person) => (
                <option key={person.id} value={person.id!}>
                  {person.display_name}
                </option>
              ))}
          </Choice>
          <Button
            type="submit"
            variant="outline"
            disabled={action.busy || !id}
            className="h-11 w-fit"
          >
            Reatribuir orientador
          </Button>
        </form>
      )}
      <WorkflowError error={action.error} />
    </WorkspaceSection>
  )
}
