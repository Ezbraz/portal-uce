import { useWorkflowAction } from './use-workflow-action'
import { useCallback, useState } from 'react'
import { FormField } from '@/components/form-field'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { SearchInput } from '@/components/search-input'
import { Button } from '@/components/ui/button'
import { useConfirmation } from '@/hooks/use-confirmation'
import { useCatalogQuery } from './use-catalog-query'
import {
  assignProfessor,
  listProfessors,
  reviewVersion,
  searchProjectStudents,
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
  const confirmation = useConfirmation()
  if (version?.status !== 'in_review' || !version.review_token) return null
  const token = version.review_token
  const versionId = version.id
  async function decision(approve: boolean) {
    setValidation('')
    if (!approve && !notes.trim()) {
      setValidation('Informe a justificativa dos ajustes solicitados.')
      return
    }
    if (
      !(await confirmation.confirm(
        approve
          ? {
              title: 'Publicar versão',
              description:
                'A versão enviada e seus materiais substituirão a publicação atual no catálogo.',
              action: 'Confirmar publicação',
            }
          : {
              title: 'Devolver versão para ajustes',
              description:
                'Os estudantes receberão o parecer e poderão editar e reenviar a versão.',
              action: 'Enviar parecer',
            },
      ))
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
      <p className="text-sm text-muted-foreground">
        A justificativa é obrigatória ao solicitar ajustes.
      </p>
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
      {confirmation.dialog}
    </WorkspaceSection>
  )
}

export function TeamPanel({
  workspace,
  onChange,
  canManage = false,
}: Controls & { canManage?: boolean }) {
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
          <StudentSelector
            project={workspace.project.id}
            busy={action.busy}
            onAdd={change}
          />
        ))}
      <WorkflowError error={action.error} />
    </WorkspaceSection>
  )
}

function StudentSelector({
  project,
  busy,
  onAdd,
}: {
  project: string
  busy: boolean
  onAdd: (id: string, canEdit: boolean) => void
}) {
  const [query, setQuery] = useState('')
  const [term, setTerm] = useState('')
  const [member, setMember] = useState('')
  const [canEdit, setCanEdit] = useState(false)
  const load = useCallback(
    (signal: AbortSignal) => searchProjectStudents(project, term, signal),
    [project, term],
  )
  const { result, retry } = useCatalogQuery(load)
  const candidates = result.status === 'ready' ? result.data : []
  const selected = candidates.some(({ profile_id }) => profile_id === member)
  return (
    <div className="grid gap-3 border-t pt-4">
      <h3 className="font-semibold text-primary">Vincular estudante</h3>
      <p className="text-sm text-muted-foreground">
        Digite pelo menos três caracteres do início do nome. A busca mostra
        estudantes aprovados que ainda não integram a equipe.
      </p>
      <form
        role="search"
        className="flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          if (query.trim().length < 3) return
          setMember('')
          setTerm(query.trim())
        }}
      >
        <div className="min-w-0 flex-1">
          <SearchInput
            label="Nome do estudante"
            value={query}
            onChange={(value) => setQuery(value.slice(0, 100))}
          />
        </div>
        <Button
          type="submit"
          variant="outline"
          className="h-11"
          disabled={busy || query.trim().length < 3}
        >
          Buscar estudante
        </Button>
      </form>
      {term &&
        (result.status === 'loading' ? (
          <LoadingState label="Buscando estudantes…" />
        ) : result.status === 'error' ? (
          <ErrorState
            title="Busca indisponível"
            description="Tente buscar estudantes novamente."
            onRetry={retry}
          />
        ) : !candidates.length ? (
          <EmptyState
            title="Nenhum estudante encontrado"
            description="Confira o início do nome ou tente um termo diferente."
          />
        ) : (
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault()
              if (selected && !busy) onAdd(member, canEdit)
            }}
          >
            <Choice
              label="Estudante encontrado"
              value={member}
              onChange={(event) => setMember(event.target.value)}
              disabled={busy}
            >
              <option value="">Selecione um estudante</option>
              {candidates.map(({ profile_id, display_name }) => (
                <option key={profile_id} value={profile_id}>
                  {display_name}
                  {candidates.some(
                    (other) =>
                      other.profile_id !== profile_id &&
                      other.display_name === display_name,
                  )
                    ? ` · ${profile_id.slice(-8)}`
                    : ''}
                </option>
              ))}
            </Choice>
            <label className="flex min-h-11 items-center gap-3 text-sm">
              <input
                type="checkbox"
                checked={canEdit}
                onChange={(event) => setCanEdit(event.target.checked)}
                disabled={busy}
              />{' '}
              Permitir edição
            </label>
            <Button
              type="submit"
              variant="outline"
              className="h-11 w-fit"
              disabled={!selected || busy}
            >
              Vincular estudante
            </Button>
          </form>
        ))}
    </div>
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
