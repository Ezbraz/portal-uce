import { useDeferredValue, useEffect, useState } from 'react'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { FormField } from '@/components/form-field'
import { PageHeader } from '@/components/page-header'
import { SearchInput } from '@/components/search-input'
import { Button } from '@/components/ui/button'
import { accountStatusLabels, roleLabels } from '@/features/auth/account-routes'
import type { AccountRole, AccountStatus } from '@/features/auth/auth-context'
import { FormMessage, SubmitButton } from '@/features/auth/auth-input'
import { authErrorCode } from '@/features/auth/auth-service'
import {
  listUsers,
  setUserAccess,
  usersPageSize,
  type ManagedUser,
} from '@/features/auth/admin-users-service'
import { useAuth } from '@/hooks/use-auth'

const selectClass =
  'h-11 min-w-0 rounded-lg border border-input bg-card px-3 text-sm focus-visible:ring-ring'
const roles = Object.entries(roleLabels)
const statuses = Object.entries(accountStatusLabels)

function UserAccessForm({
  user,
  onSaved,
}: {
  user: ManagedUser
  onSaved: (message: string) => void
}) {
  const [role, setRole] = useState(user.role)
  const [status, setStatus] = useState(user.status)
  const [identified, setIdentified] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const promotion = role !== user.role && role !== 'student'
  const invalid = role !== 'student' && status === 'pending'
  const label =
    status === 'disabled' && user.status === 'pending'
      ? 'Recusar acesso'
      : status === 'disabled' && user.status !== 'disabled'
        ? 'Desativar conta'
        : status === 'approved' && user.status === 'disabled'
          ? 'Reativar conta'
          : status === 'approved' &&
              user.status === 'pending' &&
              role === 'student'
            ? 'Aprovar estudante'
            : 'Salvar acesso'

  async function save() {
    if (
      busy ||
      invalid ||
      (promotion && !identified) ||
      (role === user.role && status === user.status)
    )
      return
    setBusy(true)
    setError('')
    try {
      await setUserAccess(user.id, role, status)
      onSaved(`Acesso atualizado para ${user.display_name}.`)
    } catch (error) {
      setError(
        authErrorCode(error) === '23514'
          ? 'O banco não permite essa combinação ou o papel está vinculado a um projeto.'
          : authErrorCode(error) === '42501'
            ? 'Sua conta não tem permissão para alterar este acesso.'
            : 'Não foi possível alterar o acesso. Atualize a lista e tente novamente.',
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <form
      className="grid gap-4"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2">
        <legend className="mb-2 text-sm font-semibold text-primary">
          Alterar acesso
        </legend>
        <FormField label="Novo papel">
          {(props) => (
            <select
              {...props}
              className={selectClass}
              value={role}
              onChange={(event) => {
                setRole(event.target.value as AccountRole)
                setIdentified(false)
              }}
            >
              {roles.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label="Nova situação">
          {(props) => (
            <select
              {...props}
              className={selectClass}
              value={status}
              onChange={(event) =>
                setStatus(event.target.value as AccountStatus)
              }
            >
              {statuses
                .filter(
                  ([value]) => value !== 'pending' || user.status === 'pending',
                )
                .map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
            </select>
          )}
        </FormField>
      </fieldset>
      {promotion && (
        <label className="flex items-start gap-2 text-sm text-muted-foreground">
          <input
            type="checkbox"
            checked={identified}
            onChange={(event) => setIdentified(event.target.checked)}
            className="mt-0.5 size-4 accent-primary"
          />
          Confirmei a identidade e o convite desta pessoa no Supabase Auth.
        </label>
      )}
      <FormMessage
        error={
          error ||
          (invalid
            ? 'Professor e administrador precisam estar aprovados ou desativados.'
            : undefined)
        }
      />
      <fieldset
        disabled={
          invalid ||
          (promotion && !identified) ||
          (role === user.role && status === user.status)
        }
        className="w-fit"
      >
        <SubmitButton busy={busy}>{label}</SubmitButton>
      </fieldset>
    </form>
  )
}

export function AdminUsersPage() {
  const { state } = useAuth()
  const [name, setName] = useState('')
  const deferredName = useDeferredValue(name)
  const [role, setRole] = useState<AccountRole | ''>('')
  const [status, setStatus] = useState<AccountStatus | ''>('')
  const [page, setPage] = useState(1)
  const [attempt, reload] = useState(0)
  const [notice, setNotice] = useState('')
  const [result, setResult] = useState<{
    key: string
    data: Awaited<ReturnType<typeof listUsers>> | 'error'
  }>()

  const authorized =
    state.status === 'ready' &&
    state.profile.role === 'admin' &&
    state.profile.status === 'approved'
  const key = JSON.stringify([deferredName, role, status, page, attempt])
  useEffect(() => {
    if (!authorized) return
    const abort = new AbortController()
    void listUsers(
      { name: deferredName, role, status, page },
      abort.signal,
    ).then(
      (data) => {
        if (!abort.signal.aborted) setResult({ key, data })
      },
      () => {
        if (!abort.signal.aborted) setResult({ key, data: 'error' })
      },
    )
    return () => abort.abort()
  }, [authorized, deferredName, role, status, page, key])

  if (!authorized) return null
  const data = result?.key === key ? result.data : undefined
  const lastPage =
    data && data !== 'error'
      ? Math.max(1, Math.ceil(data.count / usersPageSize))
      : page

  return (
    <div className="grid gap-6">
      <PageHeader
        title="Usuários"
        description="Consulte os perfis cadastrados e gerencie o acesso ao portal."
      />
      <div className="grid items-end gap-4 sm:grid-cols-2 xl:grid-cols-[minmax(12rem,1fr)_minmax(10rem,1fr)_minmax(10rem,1fr)_auto]">
        <SearchInput
          label="Buscar por nome"
          value={name}
          onChange={(value) => {
            setPage(1)
            setName(value)
          }}
        />
        <FormField label="Papel">
          {(props) => (
            <select
              {...props}
              className={selectClass}
              value={role}
              onChange={(event) => {
                setPage(1)
                setRole(event.target.value as AccountRole | '')
              }}
            >
              <option value="">Todos</option>
              {roles.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <FormField label="Situação">
          {(props) => (
            <select
              {...props}
              className={selectClass}
              value={status}
              onChange={(event) => {
                setPage(1)
                setStatus(event.target.value as AccountStatus | '')
              }}
            >
              <option value="">Todas</option>
              {statuses.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </FormField>
        <Button
          type="button"
          variant="outline"
          className="h-11 justify-self-start px-4"
          onClick={() => {
            setPage(1)
            setName('')
            setRole('student')
            setStatus('pending')
          }}
        >
          Estudantes pendentes
        </Button>
      </div>
      <FormMessage notice={notice} />
      {!data ? (
        <LoadingState label="Carregando usuários…" />
      ) : data === 'error' ? (
        <ErrorState
          title="Lista indisponível"
          description="Confira sua conexão e permissão, depois carregue a lista novamente."
          onRetry={() => reload((value) => value + 1)}
        />
      ) : data.users.length === 0 ? (
        <EmptyState
          title="Nenhum usuário encontrado"
          description="Altere os filtros ou volte à primeira página."
        />
      ) : (
        <ul className="grid gap-3" aria-label="Usuários cadastrados">
          {data.users.map((user) => (
            <li key={user.id} className="rounded-lg border bg-card p-4">
              <details>
                <summary className="min-h-10 cursor-pointer rounded-sm py-2 font-semibold text-primary">
                  {user.display_name}{' '}
                  <span className="text-sm font-normal text-muted-foreground">
                    · {roleLabels[user.role]} ·{' '}
                    {accountStatusLabels[user.status]}
                  </span>
                </summary>
                <dl className="my-3 grid gap-2 border-y py-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-semibold text-primary">Matrícula</dt>
                    <dd>
                      {user.profile_academic_data?.enrollment_number ??
                        'Sem registro'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-primary">Curso</dt>
                    <dd>
                      {user.profile_academic_data?.academic_program ??
                        'Sem registro'}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-semibold text-primary">
                      Identificador da conta
                    </dt>
                    <dd className="wrap-anywhere">{user.id}</dd>
                  </div>
                </dl>
                {user.id === state.profile.id ? (
                  <p className="text-sm text-muted-foreground">
                    Outro administrador deve alterar o acesso desta conta.
                  </p>
                ) : (
                  <UserAccessForm
                    key={`${user.role}:${user.status}`}
                    user={user}
                    onSaved={(message) => {
                      setNotice(message)
                      reload((value) => value + 1)
                    }}
                  />
                )}
              </details>
            </li>
          ))}
        </ul>
      )}
      {data && data !== 'error' && (page > 1 || lastPage > 1) && (
        <nav
          className="flex flex-wrap items-center gap-3"
          aria-label="Paginação de usuários"
        >
          <Button
            type="button"
            variant="outline"
            className="h-10"
            disabled={page === 1}
            onClick={() => setPage(Math.max(1, page - 1))}
          >
            Anterior
          </Button>
          <span className="text-sm text-muted-foreground">
            Página {page} de {lastPage}
          </span>
          <Button
            type="button"
            variant="outline"
            className="h-10"
            disabled={page >= lastPage}
            onClick={() => setPage(page + 1)}
          >
            Próxima
          </Button>
        </nav>
      )}
    </div>
  )
}
