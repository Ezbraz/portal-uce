import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import {
  EmptyState,
  ErrorState,
  LoadingState,
} from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { SearchInput } from '@/components/search-input'
import { StatusBadge } from '@/components/status-badge'
import { Button } from '@/components/ui/button'
import { roleArea } from '@/features/auth/account-routes'
import { AuthInput } from '@/features/auth/auth-input'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { Choice } from '@/features/projects/workflow-ui'
import {
  listInterests,
  type InterestFilters,
} from '@/features/proposals/participation'
import { ProposalPagination } from '@/features/proposals/proposal-pagination'
import {
  filterValue,
  proposalDate,
  proposalKinds,
  proposalStages,
} from '@/features/proposals/proposals'
import { useAuth } from '@/hooks/use-auth'

const roles = { student: 'Estudante', professor: 'Professor' }
const initialFilters: InterestFilters = {
  search: '',
  kind: '',
  stage: '',
  role: '',
  start: '',
  end: '',
}

export function InterestsPage() {
  const { state } = useAuth()
  if (state.status !== 'ready') return null
  const { id, role } = state.profile
  return (
    <InterestsList
      key={id}
      area={roleArea[role]}
      profile={role === 'admin' ? undefined : id}
    />
  )
}

function InterestsList({ area, profile }: { area: string; profile?: string }) {
  const admin = !profile
  const [draft, setDraft] = useState('')
  const [filters, setFilters] = useState(initialFilters)
  const [page, setPage] = useState(1)
  const dateError = Boolean(
    filters.start && filters.end && filters.start > filters.end,
  )
  const load = useCallback(
    (signal: AbortSignal) =>
      dateError
        ? Promise.resolve({ items: [], count: 0 })
        : listInterests(filters, page, signal, profile),
    [filters, page, profile, dateError],
  )
  const { result, retry } = useCatalogQuery(load)
  const title = admin ? 'Manifestações de interesse' : 'Meus interesses'

  function apply<T extends keyof InterestFilters>(
    key: T,
    value: InterestFilters[T],
  ) {
    setFilters((current) =>
      current[key] === value ? current : { ...current, [key]: value },
    )
    setPage(1)
  }

  return (
    <div className="grid gap-5">
      <Breadcrumbs
        items={[{ label: 'Minha área', to: `/${area}` }, { label: title }]}
      />
      <PageHeader
        title={title}
        description={
          admin
            ? 'Consulte quem manifestou interesse nas propostas do mural.'
            : 'Acompanhe as propostas nas quais você manifestou interesse.'
        }
      />
      <form
        role="search"
        className="flex max-w-xl flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault()
          apply('search', draft.trim())
        }}
      >
        <div className="min-w-0 flex-1">
          <SearchInput
            label="Buscar propostas"
            value={draft}
            onChange={(value) => setDraft(value.slice(0, 120))}
            placeholder={admin ? 'Título da proposta' : 'Título ou descrição'}
          />
        </div>
        <Button type="submit" variant="outline" className="h-11">
          Buscar
        </Button>
      </form>
      {admin ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <Choice
            label="Papel"
            value={filters.role}
            onChange={(event) =>
              apply('role', filterValue(event.target.value, roles))
            }
          >
            <option value="">Todos os papéis</option>
            {Object.entries(roles).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Choice>
          <AuthInput
            label="De (UTC)"
            required={false}
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={filters.start}
            onChange={(event) =>
              apply(
                'start',
                event.target.validity.valid ? event.target.value : '',
              )
            }
          />
          <AuthInput
            label="Até (UTC)"
            required={false}
            type="date"
            min="0001-01-01"
            max="9999-12-31"
            value={filters.end}
            onChange={(event) =>
              apply(
                'end',
                event.target.validity.valid ? event.target.value : '',
              )
            }
          />
        </div>
      ) : (
        <div className="grid max-w-xl gap-3 sm:grid-cols-2">
          <Choice
            label="Tipo"
            value={filters.kind}
            onChange={(event) =>
              apply('kind', filterValue(event.target.value, proposalKinds))
            }
          >
            <option value="">Todos os tipos</option>
            {Object.entries(proposalKinds).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Choice>
          <Choice
            label="Situação de desenvolvimento"
            value={filters.stage}
            onChange={(event) =>
              apply('stage', filterValue(event.target.value, proposalStages))
            }
          >
            <option value="">Todas as situações</option>
            {Object.entries(proposalStages).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Choice>
        </div>
      )}
      {dateError ? (
        <p role="alert" className="text-sm text-destructive">
          A data final deve ser igual ou posterior à inicial.
        </p>
      ) : result.status === 'loading' ? (
        <LoadingState label="Carregando interesses…" />
      ) : result.status === 'error' ? (
        <ErrorState
          title="Interesses indisponíveis"
          description="Tente carregar a lista novamente."
          onRetry={retry}
        />
      ) : (
        <>
          {result.data.items.length ? (
            <ul aria-label={title} className="grid gap-4">
              {result.data.items.map((item) => (
                <li
                  key={item.id}
                  className="grid gap-3 rounded-xl border bg-card p-5 wrap-anywhere"
                >
                  <h2 className="text-lg font-semibold text-primary">
                    <Link
                      className="underline-offset-4 hover:underline"
                      to={`/propostas/${item.proposal_id}`}
                    >
                      {item.title}
                    </Link>
                  </h2>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    {item.development_stage && (
                      <StatusBadge status={item.development_stage} />
                    )}
                    {item.kind && <span>{proposalKinds[item.kind]}</span>}
                  </div>
                  {admin ? (
                    <p className="text-sm">
                      {item.display_name ?? 'Nome indisponível'}
                      {item.role && (
                        <span className="text-muted-foreground">
                          {' '}
                          ·{' '}
                          {item.role === 'admin'
                            ? 'Administrador'
                            : roles[item.role]}
                        </span>
                      )}
                    </p>
                  ) : (
                    <p className="line-clamp-3 text-sm">{item.description}</p>
                  )}
                  {item.created_at && (
                    <p className="text-sm text-muted-foreground">
                      Interesse registrado em{' '}
                      <time dateTime={item.created_at}>
                        {proposalDate(item.created_at)}
                      </time>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <EmptyState
              title="Nenhum interesse encontrado"
              description="Altere a consulta ou explore propostas no mural."
              action={
                <Button asChild variant="outline">
                  <Link to="/propostas">Ver mural</Link>
                </Button>
              }
            />
          )}
          <ProposalPagination
            page={page}
            count={result.data.count}
            onChange={setPage}
            label="Paginação de interesses"
          />
        </>
      )}
    </div>
  )
}
