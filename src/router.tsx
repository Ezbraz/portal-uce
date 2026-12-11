import { ProjectsPage, ProjectDetailsPage } from '@/pages/project-pages'
import { createBrowserRouter } from 'react-router'
import { GuestGate, ProtectedArea } from '@/features/auth/access-gates'
import { AuthLayout } from '@/layouts/auth-layout'
import { PublicLayout } from '@/layouts/public-layout'
import { RootLayout, RouteError, RouteLoading } from '@/layouts/root-layout'
import { AboutPage } from '@/pages/about-page'
import { AcademicTermsPage } from '@/pages/academic-terms-page'
import { CommentsModerationPage } from '@/pages/comments-moderation-page'
import {
  NewProjectPage,
  WorkspaceProjectPage,
  WorkspaceProjectsPage,
} from '@/pages/project-workspace-pages'
import {
  AccountProfilePage,
  AccountStatusPage,
  WorkspaceHomePage,
} from '@/pages/account-page'
import { AdminUsersPage } from '@/pages/admin-users-page'
import { ConfirmEmailPage, ResetPasswordPage } from '@/pages/auth-link-page'
import { LoginPage, RecoveryRequestPage, SignUpPage } from '@/pages/auth-page'
import {
  NewProposalPage,
  ProposalDetailsPage,
  ProposalsPage,
} from '@/pages/proposal-pages'
import { ProposalsModerationPage } from '@/pages/proposals-moderation-page'
import { InterestsPage } from '@/pages/interests-page'
import { ProposalSelectionPage } from '@/pages/proposal-selection-page'
import { HomePage } from '@/pages/home-page'
import { NotFoundPage } from '@/pages/not-found-page'

export const router = createBrowserRouter([
  {
    Component: RootLayout,
    HydrateFallback: RouteLoading,
    ErrorBoundary: RouteError,
    children: [
      {
        Component: PublicLayout,
        children: [
          { index: true, Component: HomePage },
          {
            path: 'projetos',
            Component: ProjectsPage,
            handle: { title: 'Catálogo de projetos' },
          },
          {
            path: 'projetos/:id',
            Component: ProjectDetailsPage,
            handle: { title: 'Projeto' },
          },
          {
            path: 'propostas',
            Component: ProposalsPage,
            handle: { title: 'Mural de propostas' },
          },
          {
            path: 'propostas/nova',
            Component: NewProposalPage,
            handle: { title: 'Nova proposta' },
          },
          {
            path: 'propostas/:id',
            Component: ProposalDetailsPage,
            handle: { title: 'Proposta' },
          },
          { path: 'sobre', Component: AboutPage, handle: { title: 'Sobre' } },
          {
            path: '*',
            Component: NotFoundPage,
            handle: { title: 'Página não encontrada' },
          },
        ],
      },
      {
        Component: AuthLayout,
        children: [
          {
            Component: GuestGate,
            children: [
              {
                path: 'entrar',
                Component: LoginPage,
                handle: { title: 'Entrar' },
              },
              {
                path: 'cadastro',
                Component: SignUpPage,
                handle: { title: 'Criar conta' },
              },
            ],
          },
          {
            path: 'recuperar-senha',
            Component: RecoveryRequestPage,
            handle: { title: 'Recuperar senha' },
          },
          {
            path: 'redefinir-senha',
            Component: ResetPasswordPage,
            handle: { title: 'Redefinir senha' },
          },
          {
            path: 'confirmar-email',
            Component: ConfirmEmailPage,
            handle: { title: 'Confirmar e-mail' },
          },
          {
            path: 'aguardando-aprovacao',
            Component: AccountStatusPage,
            handle: { title: 'Aguardando aprovação' },
          },
          {
            path: 'situacao-conta',
            Component: AccountStatusPage,
            handle: { title: 'Situação da conta' },
          },
        ],
      },
      {
        element: <ProtectedArea role="student" />,
        children: [
          {
            path: 'estudante/interesses',
            Component: InterestsPage,
            handle: { title: 'Meus interesses' },
          },
          {
            path: 'estudante/projetos',
            Component: WorkspaceProjectsPage,
            handle: { title: 'Meus projetos' },
          },
          {
            path: 'estudante/projetos/novo',
            Component: NewProjectPage,
            handle: { title: 'Novo projeto' },
          },
          {
            path: 'estudante/projetos/:id',
            Component: WorkspaceProjectPage,
            handle: { title: 'Projeto' },
          },
          {
            path: 'estudante/projetos/:id/editar',
            Component: WorkspaceProjectPage,
            handle: { title: 'Editar projeto' },
          },
          {
            path: 'estudante',
            Component: WorkspaceHomePage,
            handle: { title: 'Estudante' },
          },
        ],
      },
      {
        element: <ProtectedArea role="professor" />,
        children: [
          {
            path: 'professor/interesses',
            Component: InterestsPage,
            handle: { title: 'Meus interesses' },
          },
          {
            path: 'professor/propostas',
            Component: ProposalSelectionPage,
            handle: { title: 'Seleção de propostas' },
          },
          {
            path: 'professor/comentarios',
            Component: CommentsModerationPage,
            handle: { title: 'Comentários' },
          },
          {
            path: 'professor/projetos',
            Component: WorkspaceProjectsPage,
            handle: { title: 'Projetos orientados' },
          },
          {
            path: 'professor/avaliacoes',
            Component: WorkspaceProjectsPage,
            handle: { title: 'Avaliações' },
          },
          {
            path: 'professor/projetos/:id',
            Component: WorkspaceProjectPage,
            handle: { title: 'Projeto' },
          },
          {
            path: 'professor',
            Component: WorkspaceHomePage,
            handle: { title: 'Professor' },
          },
        ],
      },
      {
        element: <ProtectedArea role="admin" />,
        children: [
          {
            path: 'admin/interesses',
            Component: InterestsPage,
            handle: { title: 'Manifestações de interesse' },
          },
          {
            path: 'admin/propostas/selecionar',
            Component: ProposalSelectionPage,
            handle: { title: 'Seleção de propostas' },
          },
          {
            path: 'admin/propostas',
            Component: ProposalsModerationPage,
            handle: { title: 'Moderação de propostas' },
          },
          {
            path: 'admin/comentarios',
            Component: CommentsModerationPage,
            handle: { title: 'Comentários' },
          },
          {
            path: 'admin/projetos',
            Component: WorkspaceProjectsPage,
            handle: { title: 'Projetos' },
          },
          {
            path: 'admin/projetos/:id',
            Component: WorkspaceProjectPage,
            handle: { title: 'Projeto' },
          },
          {
            path: 'admin/periodos',
            Component: AcademicTermsPage,
            handle: { title: 'Períodos letivos' },
          },
          {
            path: 'admin',
            Component: WorkspaceHomePage,
            handle: { title: 'Administração' },
          },
          {
            path: 'admin/usuarios',
            Component: AdminUsersPage,
            handle: { title: 'Usuários' },
          },
        ],
      },
      {
        Component: ProtectedArea,
        children: [
          {
            path: 'perfil',
            Component: AccountProfilePage,
            handle: { title: 'Meu perfil' },
          },
        ],
      },
    ],
  },
])
