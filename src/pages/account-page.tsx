import { Link, Navigate, useLocation } from 'react-router'
import {
  ArrowRight,
  CalendarDays,
  ClipboardCheck,
  FilePlus2,
  FolderOpen,
  Heart,
  MessageSquare,
  Users,
  Workflow,
} from 'lucide-react'
import { ErrorState, LoadingState } from '@/components/content-states'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { SignOutButton } from '@/features/auth/account-actions'
import {
  accountDestination,
  accountStatusLabels,
  roleLabels,
} from '@/features/auth/account-routes'
import { AcademicProfile, DisplayNameForm } from '@/features/auth/profile-forms'
import { useAuth } from '@/hooks/use-auth'

const workspace = {
  student: {
    title: 'Área do estudante',
    actions: [
      [
        '/estudante/projetos',
        'Meus projetos',
        'Consulte suas versões em trabalho e publicações.',
        FolderOpen,
      ],
      [
        '/estudante/projetos/novo',
        'Criar projeto',
        'Inicie um rascunho e defina a disciplina, o período e o orientador.',
        FilePlus2,
      ],
      [
        '/estudante/projetos?situacao=in_review',
        'Projetos aguardando avaliação',
        'Acompanhe as versões que você já enviou ao orientador.',
        ClipboardCheck,
      ],
      [
        '/estudante/interesses',
        'Meus interesses',
        'Acompanhe as propostas nas quais você manifestou interesse.',
        Heart,
      ],
    ],
  },
  professor: {
    title: 'Área do professor',
    actions: [
      [
        '/professor/projetos',
        'Projetos sob responsabilidade',
        'Consulte projetos e gerencie suas equipes.',
        FolderOpen,
      ],
      [
        '/professor/avaliacoes',
        'Avaliações pendentes',
        'Veja versões submetidas, dê um parecer ou publique.',
        ClipboardCheck,
      ],
      [
        '/professor/comentarios',
        'Comentários para moderação',
        'Revise os comentários recebidos pelos seus projetos.',
        MessageSquare,
      ],
      [
        '/professor/propostas',
        'Seleção de propostas',
        'Vincule uma proposta disponível a um projeto sob sua responsabilidade.',
        Workflow,
      ],
      [
        '/professor/interesses',
        'Meus interesses',
        'Acompanhe os interesses que você registrou no mural.',
        Heart,
      ],
    ],
  },
  admin: {
    title: 'Administração',
    actions: [
      [
        '/admin/usuarios',
        'Usuários',
        'Consulte contas, aprove cadastros e gerencie o acesso.',
        Users,
      ],
      [
        '/admin/projetos',
        'Projetos',
        'Consulte versões, equipes e responsáveis em toda a base.',
        FolderOpen,
      ],
      [
        '/admin/periodos',
        'Períodos letivos',
        'Cadastre e atualize a vigência dos períodos.',
        CalendarDays,
      ],
      [
        '/admin/comentarios',
        'Comentários',
        'Consulte e modere comentários dos projetos.',
        MessageSquare,
      ],
      [
        '/admin/propostas',
        'Moderação de propostas',
        'Revise os envios antes da publicação no mural.',
        ClipboardCheck,
      ],
      [
        '/admin/interesses',
        'Manifestações de interesse',
        'Consulte registros por proposta, papel e período.',
        Heart,
      ],
      [
        '/admin/propostas/selecionar',
        'Seleção de propostas',
        'Selecione propostas disponíveis e vincule-as a projetos.',
        Workflow,
      ],
    ],
  },
} as const

export function AccountStatusPage() {
  const { state, refresh } = useAuth()
  const { pathname } = useLocation()
  if (state.status === 'initializing' || state.status === 'loading')
    return <LoadingState label="Consultando sua conta…" />
  if (state.status === 'anonymous') return <Navigate to="/entrar" replace />
  if (
    state.status === 'recovery' ||
    (state.status === 'ready' && state.profile.status === 'approved')
  ) {
    return <Navigate to={accountDestination(state) ?? '/entrar'} replace />
  }
  if (state.status === 'error')
    return (
      <div className="grid gap-4">
        <ErrorState
          title="Não foi possível consultar a conta"
          description={state.message}
          onRetry={refresh}
        />
        {state.session && <SignOutButton />}
      </div>
    )
  if (state.status === 'blocked') {
    if (pathname !== '/situacao-conta')
      return <Navigate to="/situacao-conta" replace />
    return (
      <div className="grid gap-5">
        <PageHeader
          title="Acesso indisponível"
          description="Seu perfil não está disponível para acesso às áreas privadas. Se precisar de ajuda, procure a administração do portal."
        />
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={refresh}
            className="h-11 px-3"
          >
            Consultar novamente
          </Button>
          <SignOutButton />
        </div>
      </div>
    )
  }
  if (pathname !== '/aguardando-aprovacao')
    return <Navigate to="/aguardando-aprovacao" replace />
  return (
    <div className="grid gap-6">
      <PageHeader
        title="Aguardando aprovação"
        description="Seu perfil de estudante está em análise. Confira ou complete seus dados acadêmicos enquanto aguarda."
      />
      <AcademicProfile key={state.profile.id} userId={state.profile.id} />
      <div className="flex flex-wrap gap-2 border-t pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={refresh}
          className="h-11 px-3"
        >
          Atualizar situação
        </Button>
        <SignOutButton />
      </div>
    </div>
  )
}

export function AccountProfilePage() {
  const { state } = useAuth()
  if (state.status !== 'ready') return null
  const { profile } = state
  return (
    <div className="grid gap-7">
      <PageHeader
        title="Meu perfil"
        description={`${roleLabels[profile.role]} · Conta ${accountStatusLabels[profile.status].toLocaleLowerCase('pt-BR')}`}
      />
      <DisplayNameForm
        key={`nome:${profile.id}`}
        userId={profile.id}
        name={profile.display_name}
      />
      {profile.role === 'student' && (
        <AcademicProfile key={`academico:${profile.id}`} userId={profile.id} />
      )}
    </div>
  )
}

export function WorkspaceHomePage() {
  const { state } = useAuth()
  const { state: navigationState } = useLocation()
  if (state.status !== 'ready') return null
  const area = workspace[state.profile.role]
  return (
    <div className="grid gap-6">
      <PageHeader
        title={area.title}
        description={`Olá, ${state.profile.display_name}.`}
      />
      {navigationState?.restricted && (
        <p
          role="status"
          className="rounded-lg bg-blue-soft p-3 text-sm text-primary"
        >
          Essa área não está disponível para seu perfil.
        </p>
      )}
      <ul
        aria-label="Ações da área de trabalho"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
      >
        {area.actions.map(([to, label, description, Icon]) => (
          <li key={to} className="min-w-0">
            <Card asChild>
              <Link
                to={to}
                className="h-full gap-3 p-5 hover:ring-secondary/40"
              >
                <Icon aria-hidden="true" className="size-5 text-secondary" />
                <h2 className="flex items-start justify-between gap-2 font-semibold text-primary">
                  {label}
                  <ArrowRight
                    aria-hidden="true"
                    className="mt-1 size-4 shrink-0 text-secondary"
                  />
                </h2>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  {description}
                </p>
              </Link>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}
