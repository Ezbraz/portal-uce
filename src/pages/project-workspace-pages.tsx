import { useWorkflowAction } from '@/features/projects/use-workflow-action'
import { zodResolver } from '@hookform/resolvers/zod'
import { lazy, Suspense, useCallback, useState } from 'react'
import { useForm } from 'react-hook-form'
import {
  Link,
  useLocation,
  useNavigate,
  useParams,
  useSearchParams,
} from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { roleArea } from '@/features/auth/account-routes'
import {
  ProfessorAssignment,
  ReviewPanel,
  TeamPanel,
} from '@/features/projects/project-review'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { createProjectSchema } from '@/features/projects/workflow-schemas'
import {
  BackToProjects,
  Choice,
  WorkflowError,
  WorkspaceSection,
} from '@/features/projects/workflow-ui'
import {
  createProject,
  listWorkspace,
  loadReferences,
  openRevision,
  projectStatus,
  readWorkspace,
  type Version,
  type Workspace,
} from '@/features/projects/workspace'
import { useAuth } from '@/hooks/use-auth'
import { ProjectProposals } from '@/features/proposals/project-proposals'
import { ProjectMaterials } from '@/features/projects/project-materials'

const ProjectEditor = lazy(async () => ({
  default: (await import('@/features/projects/project-editor')).ProjectEditor,
}))

export function WorkspaceProjectsPage() {
  const { state } = useAuth()
  const { pathname } = useLocation()
  const reviewQueue = pathname === '/professor/avaliacoes'
  const studentId =
    state.status === 'ready' && state.profile.role === 'student'
      ? state.profile.id
      : undefined
  const load = useCallback(
    (signal: AbortSignal) => listWorkspace(signal, { studentId }),
    [studentId],
  )
  const { result, retry } = useCatalogQuery(load)
  const [params, setParams] = useSearchParams()
  const rawFilter = params.get('situacao') ?? ''
  const filter = [
    'draft',
    'in_review',
    'changes_requested',
    'approved',
    'revision',
  ].includes(rawFilter)
    ? rawFilter
    : ''
  if (state.status !== 'ready') return null
  const area = roleArea[state.profile.role]
  const rows =
    result.status === 'ready'
      ? result.data.filter(({ project, working }) => {
          return (
            (!reviewQueue || working?.status === 'in_review') &&
            (!filter ||
              (filter === 'revision'
                ? Boolean(project.published_version_id && working)
                : filter ===
                  (working?.status ??
                    (project.published_version_id ? 'approved' : 'draft'))))
          )
        })
      : []
  const title = reviewQueue
    ? 'Avaliações pendentes'
    : area === 'estudante'
      ? 'Meus projetos'
      : area === 'professor'
        ? 'Projetos sob responsabilidade'
        : 'Projetos'
  return (
    <>
      <Breadcrumbs
        items={[{ label: 'Minha área', to: `/${area}` }, { label: title }]}
      />
      <div className="grid gap-5">
        <PageHeader
          title={title}
          description={
            reviewQueue
              ? 'Consulte as versões enviadas para sua avaliação.'
              : 'Consulte o andamento dos projetos disponíveis para sua conta.'
          }
          action={
            area === 'estudante' ? (
              <Button asChild className="h-11 px-4">
                <Link to="/estudante/projetos/novo">Novo projeto</Link>
              </Button>
            ) : undefined
          }
        />
        {!reviewQueue && (
          <div className="max-w-sm">
            <Choice
              label="Situação"
              value={filter}
              onChange={(event) =>
                setParams(
                  event.target.value ? { situacao: event.target.value } : {},
                  { preventScrollReset: true },
                )
              }
            >
              <option value="">Todas</option>
              <option value="draft">Rascunho</option>
              <option value="in_review">Aguardando avaliação</option>
              <option value="changes_requested">Ajustes solicitados</option>
              <option value="approved">Publicado</option>
              <option value="revision">Atualização pendente</option>
            </Choice>
          </div>
        )}
        {result.status === 'loading' ? (
          <LoadingState label="Carregando projetos…" />
        ) : result.status === 'error' ? (
          <ErrorState
            title="Projetos indisponíveis"
            description="Tente consultar os projetos novamente."
            onRetry={retry}
          />
        ) : !rows.length ? (
          <EmptyState
            title="Nenhum projeto encontrado"
            description={
              reviewQueue
                ? 'Nenhuma versão aguarda sua avaliação.'
                : filter
                  ? 'Nenhum dos seus projetos corresponde a esta situação.'
                  : 'Ainda não há projetos disponíveis para sua conta.'
            }
            action={
              filter ? (
                <Button variant="outline" onClick={() => setParams({})}>
                  Limpar filtro
                </Button>
              ) : reviewQueue ? (
                <Button asChild variant="outline">
                  <Link to="/professor/projetos">
                    Ver projetos sob responsabilidade
                  </Link>
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="grid gap-3">
            {rows.map(({ project, published, working, professor, canEdit }) => (
              <li
                key={project.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-card p-4 wrap-anywhere"
              >
                <div className="min-w-0 space-y-1">
                  <h2 className="font-semibold text-primary">
                    {working?.title ?? published?.title ?? 'Projeto sem título'}
                  </h2>
                  <p className="text-sm text-muted-foreground">
                    {project.disciplines?.name} · {project.academic_terms?.code}{' '}
                    · {professor ?? 'Orientador indisponível'}
                  </p>
                  <StatusBadge label={projectStatus(project, working)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button asChild variant="outline" className="h-11">
                    <Link to={`/${area}/projetos/${project.id}`}>
                      {reviewQueue ? 'Abrir avaliação' : 'Ver projeto'}
                    </Link>
                  </Button>
                  {canEdit &&
                    working &&
                    (working.status === 'draft' ||
                      working.status === 'changes_requested') && (
                      <Button asChild className="h-11">
                        <Link to={`/${area}/projetos/${project.id}/editar`}>
                          Editar versão
                        </Link>
                      </Button>
                    )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  )
}

export function NewProjectPage() {
  const refs = useCatalogQuery(loadReferences)
  const navigate = useNavigate()
  const action = useWorkflowAction()
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(createProjectSchema),
    defaultValues: { discipline: '', term: '', professor: '' },
  })
  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Projetos', to: '/estudante/projetos' },
          { label: 'Novo projeto' },
        ]}
      />
      <div className="grid max-w-2xl gap-5">
        <PageHeader
          title="Novo projeto"
          description="Defina os vínculos acadêmicos para abrir um rascunho. Você poderá preencher o conteúdo depois."
        />
        {refs.result.status === 'loading' ? (
          <LoadingState label="Carregando dados acadêmicos…" />
        ) : refs.result.status === 'error' ? (
          <ErrorState
            title="Dados acadêmicos indisponíveis"
            description="Tente carregar as opções novamente."
            onRetry={refs.retry}
          />
        ) : (
          <>
            {(!refs.result.data.terms.length ||
              !refs.result.data.professors.length ||
              !refs.result.data.disciplines.length) && (
              <EmptyState
                title="Cadastro indisponível"
                description="São necessários disciplina, período e professor aprovado. Procure a administração para cadastrar as opções."
              />
            )}
            <form
              noValidate
              onSubmit={handleSubmit((values) =>
                action.run(async () => {
                  const id = await createProject({
                    target_discipline_id: values.discipline,
                    target_term_id: values.term,
                    professor_id: values.professor,
                  })
                  navigate(`/estudante/projetos/${id}/editar`, {
                    replace: true,
                    state: { notice: 'Rascunho criado.' },
                  })
                }),
              )}
            >
              <fieldset disabled={action.busy} className="grid gap-4">
                <Choice
                  label="Disciplina"
                  required
                  error={errors.discipline?.message}
                  {...register('discipline')}
                >
                  <option value="">Selecione</option>
                  {refs.result.data.disciplines.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.name}
                    </option>
                  ))}
                </Choice>
                <Choice
                  label="Período letivo"
                  required
                  error={errors.term?.message}
                  {...register('term')}
                >
                  <option value="">Selecione</option>
                  {refs.result.data.terms.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.code}
                    </option>
                  ))}
                </Choice>
                <Choice
                  label="Professor orientador"
                  required
                  error={errors.professor?.message}
                  {...register('professor')}
                >
                  <option value="">Selecione</option>
                  {refs.result.data.professors.map((row) => (
                    <option key={row.id} value={row.id ?? ''}>
                      {row.display_name}
                    </option>
                  ))}
                </Choice>
                <Button
                  type="submit"
                  className="h-11 w-fit px-4"
                  disabled={
                    !refs.result.data.terms.length ||
                    !refs.result.data.professors.length ||
                    !refs.result.data.disciplines.length
                  }
                >
                  Criar rascunho
                </Button>
              </fieldset>
            </form>
            <WorkflowError error={action.error} />
          </>
        )}
      </div>
    </>
  )
}

function VersionSummary({ version }: { version: Version }) {
  const fields = [
    ['Descrição', version.description],
    ['Objetivos', version.objectives],
    ['Público-alvo', version.target_audience],
    ['Atividades', version.activities],
    ['Metodologia', version.methodology],
    ['Resultados e impactos', version.results],
    ['Parceiros', version.partners],
    ['Situação do projeto', version.project_stage],
    ['Início', version.starts_on],
    ['Conclusão', version.ends_on],
  ]
  return (
    <WorkspaceSection
      title={`Versão ${version.version_number} · ${version.title ?? 'Sem título'}`}
    >
      {fields
        .filter(([, value]) => value?.trim())
        .map(([label, value]) => (
          <div key={label} className="grid gap-1">
            <h3 className="font-semibold text-primary">{label}</h3>
            <p className="whitespace-pre-wrap wrap-anywhere text-muted-foreground">
              {value}
            </p>
          </div>
        ))}
      {version.review_notes && (
        <div>
          <h3 className="font-semibold text-primary">Parecer do professor</h3>
          <p className="whitespace-pre-wrap wrap-anywhere">
            {version.review_notes}
          </p>
        </div>
      )}
    </WorkspaceSection>
  )
}

function ProjectWorkspace({
  workspace,
  editing,
  refresh,
  notice,
  onChange,
}: {
  workspace: Workspace
  editing: boolean
  refresh: () => void
  notice?: string
  onChange: (message: string) => void
}) {
  const { state } = useAuth()
  const { state: navigation } = useLocation()
  const navigate = useNavigate()
  const action = useWorkflowAction()
  if (state.status !== 'ready') return null
  const area = roleArea[state.profile.role]
  const { project, working, published, team } = workspace
  const path = `/${area}/projetos/${project.id}`
  const student = area === 'estudante'
  const canEdit =
    student &&
    team.some(
      (person) => person.profile_id === state.profile.id && person.can_edit,
    )
  const editable =
    working && ['draft', 'changes_requested'].includes(working.status)
  const title = working?.title ?? published?.title ?? 'Projeto sem título'
  const version = working ?? published

  return (
    <>
      <Breadcrumbs
        items={[
          { label: 'Projetos', to: `/${area}/projetos` },
          { label: title, to: editing ? path : undefined },
          ...(editing ? [{ label: 'Editar' }] : []),
        ]}
      />
      <div className="grid gap-6">
        <PageHeader
          title={editing ? 'Editar projeto' : title}
          description={`${project.disciplines?.name ?? 'Disciplina indisponível'} · ${project.academic_terms?.code ?? 'Período indisponível'} · ${team.find(({ role }) => role === 'professor')?.display_name ?? 'Orientador indisponível'}`}
          action={<StatusBadge label={projectStatus(project, working)} />}
        />
        {(notice || navigation?.notice) && (
          <p role="status" className="rounded-lg bg-blue-soft p-3 text-primary">
            {notice || navigation.notice}
          </p>
        )}
        {editing ? (
          canEdit && editable ? (
            <Suspense fallback={<LoadingState label="Carregando editor…" />}>
              <ProjectEditor
                key={working.id}
                workspace={workspace}
                version={working}
              />
            </Suspense>
          ) : (
            <EmptyState
              title="Edição indisponível"
              description="A versão está em avaliação ou sua conta não tem autorização para editar."
              action={
                <Button asChild>
                  <Link to={path}>Voltar ao projeto</Link>
                </Button>
              }
            />
          )
        ) : (
          <>
            <div className="flex flex-wrap gap-3">
              {canEdit && editable && (
                <Button asChild className="h-11">
                  <Link to={`${path}/editar`}>Editar versão</Link>
                </Button>
              )}
              {canEdit && !working && published && (
                <Button
                  type="button"
                  className="h-11"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(async () => {
                      await openRevision(project.id)
                      navigate(`${path}/editar`, {
                        state: {
                          notice:
                            'Revisão aberta. A versão publicada permanece disponível.',
                        },
                      })
                    })
                  }
                >
                  Abrir revisão
                </Button>
              )}
              {published && (
                <Button asChild variant="outline" className="h-11">
                  <Link to={`/projetos/${project.id}`}>Ver publicação</Link>
                </Button>
              )}
              <Button
                type="button"
                variant="outline"
                className="h-11"
                onClick={refresh}
              >
                Atualizar projeto
              </Button>
            </div>
            <WorkflowError error={action.error} />
            {version && <VersionSummary version={version} />}
            {version &&
              workspace.assets.some(
                (asset) => asset.version_id === version.id,
              ) && (
                <WorkspaceSection title="Materiais da versão">
                  <ProjectMaterials
                    privateAccess
                    assets={workspace.assets.filter(
                      ({ version_id }) => version_id === version.id,
                    )}
                  />
                </WorkspaceSection>
              )}
            {!student && (
              <ReviewPanel workspace={workspace} onChange={onChange} />
            )}
            <ProjectProposals
              key={project.id}
              project={project.id}
              canAdvance={!student}
            />
            <TeamPanel
              workspace={workspace}
              canManage={!student}
              onChange={onChange}
            />
            {area === 'admin' && (
              <ProfessorAssignment workspace={workspace} onChange={onChange} />
            )}
          </>
        )}
      </div>
    </>
  )
}

export function WorkspaceProjectPage() {
  const { id = '' } = useParams()
  const { pathname } = useLocation()
  return (
    <WorkspaceProjectRoute
      key={pathname}
      id={id}
      editing={pathname.endsWith('/editar')}
    />
  )
}

function WorkspaceProjectRoute({
  id,
  editing,
}: {
  id: string
  editing: boolean
}) {
  const { state } = useAuth()
  const load = useCallback(
    (signal: AbortSignal) => readWorkspace(id, signal),
    [id],
  )
  const { result, retry } = useCatalogQuery(load)
  const [notice, setNotice] = useState<{ id: string; message: string }>()
  if (state.status !== 'ready') return null
  if (result.status === 'error')
    return (
      <ErrorState
        title="Projeto indisponível"
        description="Tente consultar os dados novamente."
        onRetry={retry}
      />
    )
  if (result.status === 'ready' && !result.data)
    return (
      <EmptyState
        title="Projeto indisponível"
        description="O projeto não existe ou sua conta não tem acesso."
        action={<BackToProjects area={roleArea[state.profile.role]} />}
      />
    )
  if (result.status === 'loading' || !result.data)
    return <LoadingState label="Carregando projeto…" />
  return (
    <ProjectWorkspace
      workspace={result.data}
      editing={editing}
      refresh={retry}
      notice={notice?.id === id ? notice.message : undefined}
      onChange={(message) => {
        setNotice({ id, message })
        retry()
      }}
    />
  )
}
