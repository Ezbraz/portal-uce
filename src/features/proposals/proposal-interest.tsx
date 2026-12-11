import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { ErrorState, LoadingState } from '@/components/content-states'
import { Button } from '@/components/ui/button'
import { roleArea } from '@/features/auth/account-routes'
import { FormMessage } from '@/features/auth/auth-input'
import { useCatalogQuery } from '@/features/projects/use-catalog-query'
import { useWorkflowAction } from '@/features/projects/use-workflow-action'
import { useAuth } from '@/hooks/use-auth'
import {
  hasInterest,
  readPublicProposalProject,
  registerInterest,
} from './participation'

function InterestAction({
  proposal,
  profile,
  area,
}: {
  proposal: string
  profile: string
  area: string
}) {
  const load = useCallback(
    (signal: AbortSignal) => hasInterest(proposal, profile, signal),
    [proposal, profile],
  )
  const { result, retry } = useCatalogQuery(load)
  const action = useWorkflowAction()
  const [registration, setRegistration] = useState<'duplicate' | 'registered'>()
  if (registration || (result.status === 'ready' && result.data))
    return (
      <>
        <FormMessage
          notice={
            registration === 'registered'
              ? 'Interesse registrado com sucesso.'
              : 'Você já manifestou interesse nesta proposta.'
          }
        />
        <Link
          className="w-fit font-semibold text-secondary underline"
          to={`/${area}/interesses`}
        >
          Ver meus interesses
        </Link>
      </>
    )
  if (result.status === 'loading')
    return <LoadingState label="Consultando seu interesse…" />
  if (result.status === 'error')
    return (
      <ErrorState
        title="Interesse indisponível"
        description="Tente consultar seu interesse novamente."
        onRetry={retry}
      />
    )
  return (
    <>
      {action.error && (
        <FormMessage error="Não foi possível confirmar o registro. Consulte seu interesse ou tente novamente." />
      )}
      <div className="flex flex-wrap gap-2">
        <Button
          type="button"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () =>
              setRegistration(await registerInterest(proposal)),
            )
          }
        >
          {action.busy ? 'Registrando…' : 'Manifestar interesse'}
        </Button>
        {action.error && (
          <Button
            type="button"
            variant="outline"
            onClick={retry}
            disabled={action.busy}
          >
            Consultar registro
          </Button>
        )}
      </div>
    </>
  )
}

function InterestAccess({ proposal }: { proposal: string }) {
  const { state, refresh } = useAuth()
  if (state.status === 'initializing' || state.status === 'loading')
    return <LoadingState label="Verificando sessão…" />
  if (state.status === 'error')
    return (
      <ErrorState
        title="Sessão indisponível"
        description="Tente verificar sua sessão novamente."
        onRetry={refresh}
      />
    )
  if (state.status === 'anonymous')
    return (
      <p className="text-sm text-muted-foreground">
        <Link className="font-semibold text-secondary underline" to="/entrar">
          Entre na sua conta
        </Link>{' '}
        de estudante ou professor para manifestar interesse.
      </p>
    )
  if (state.status === 'ready' && state.profile.status === 'pending')
    return (
      <p className="text-sm text-muted-foreground">
        Sua conta aguarda aprovação.{' '}
        <Link
          className="font-semibold text-secondary underline"
          to="/aguardando-aprovacao"
        >
          Consulte a situação da conta
        </Link>
        .
      </p>
    )
  if (
    state.status !== 'ready' ||
    state.profile.status !== 'approved' ||
    state.profile.role === 'admin'
  )
    return (
      <p className="text-sm text-muted-foreground">
        A manifestação de interesse está disponível para estudantes e
        professores com conta aprovada.
      </p>
    )
  return (
    <InterestAction
      key={`${state.profile.id}:${proposal}`}
      proposal={proposal}
      profile={state.profile.id}
      area={roleArea[state.profile.role]}
    />
  )
}

export function ProposalInterest({ proposal }: { proposal: string }) {
  return (
    <section
      aria-labelledby="interesse-proposta"
      className="grid gap-3 border-t pt-5"
    >
      <h2 id="interesse-proposta" className="font-semibold text-primary">
        Manifestação de interesse
      </h2>
      <InterestAccess proposal={proposal} />
    </section>
  )
}

export function PublicProposalProject({ proposal }: { proposal: string }) {
  const load = useCallback(
    (signal: AbortSignal) => readPublicProposalProject(proposal, signal),
    [proposal],
  )
  const { result, retry } = useCatalogQuery(load)
  if (result.status === 'loading')
    return <LoadingState label="Consultando vínculo público…" />
  if (result.status === 'error')
    return (
      <ErrorState
        title="Vínculo indisponível"
        description="Tente verificar o projeto vinculado novamente."
        onRetry={retry}
      />
    )
  if (!result.data) return null
  return (
    <p>
      <Link
        className="font-semibold text-secondary underline"
        to={`/projetos/${result.data}`}
      >
        Ver projeto vinculado
      </Link>
    </p>
  )
}
