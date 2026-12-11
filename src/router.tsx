import { createBrowserRouter } from 'react-router'
import { GuestGate, ProtectedArea } from '@/features/auth/access-gates'
import { AuthLayout } from '@/layouts/auth-layout'
import { PublicLayout } from '@/layouts/public-layout'
import { RootLayout, RouteError, RouteLoading } from '@/layouts/root-layout'
import { HomePage } from '@/pages/home-page'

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
            lazy: async () => ({
              Component: (await import('@/pages/project-pages')).ProjectsPage,
            }),
            handle: { title: 'Catálogo de projetos' },
          },
          {
            path: 'projetos/:id',
            lazy: async () => ({
              Component: (await import('@/pages/project-pages'))
                .ProjectDetailsPage,
            }),
            handle: { title: 'Projeto' },
          },
          {
            path: 'propostas',
            lazy: async () => ({
              Component: (await import('@/pages/proposal-pages')).ProposalsPage,
            }),
            handle: { title: 'Mural de propostas' },
          },
          {
            path: 'propostas/nova',
            lazy: async () => ({
              Component: (await import('@/pages/proposal-pages'))
                .NewProposalPage,
            }),
            handle: { title: 'Nova proposta' },
          },
          {
            path: 'propostas/:id',
            lazy: async () => ({
              Component: (await import('@/pages/proposal-pages'))
                .ProposalDetailsPage,
            }),
            handle: { title: 'Proposta' },
          },
          {
            path: 'sobre',
            lazy: async () => ({
              Component: (await import('@/pages/about-page')).AboutPage,
            }),
            handle: { title: 'Sobre' },
          },
          {
            path: '*',
            lazy: async () => ({
              Component: (await import('@/pages/not-found-page')).NotFoundPage,
            }),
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
                lazy: async () => ({
                  Component: (await import('@/pages/auth-page')).LoginPage,
                }),
                handle: { title: 'Entrar' },
              },
              {
                path: 'cadastro',
                lazy: async () => ({
                  Component: (await import('@/pages/auth-page')).SignUpPage,
                }),
                handle: { title: 'Criar conta' },
              },
            ],
          },
          {
            path: 'recuperar-senha',
            lazy: async () => ({
              Component: (await import('@/pages/auth-page'))
                .RecoveryRequestPage,
            }),
            handle: { title: 'Recuperar senha' },
          },
          {
            path: 'redefinir-senha',
            lazy: async () => ({
              Component: (await import('@/pages/auth-link-page'))
                .ResetPasswordPage,
            }),
            handle: { title: 'Redefinir senha' },
          },
          {
            path: 'confirmar-email',
            lazy: async () => ({
              Component: (await import('@/pages/auth-link-page'))
                .ConfirmEmailPage,
            }),
            handle: { title: 'Confirmar e-mail' },
          },
          {
            path: 'aguardando-aprovacao',
            lazy: async () => ({
              Component: (await import('@/pages/account-page'))
                .AccountStatusPage,
            }),
            handle: { title: 'Aguardando aprovação' },
          },
          {
            path: 'situacao-conta',
            lazy: async () => ({
              Component: (await import('@/pages/account-page'))
                .AccountStatusPage,
            }),
            handle: { title: 'Situação da conta' },
          },
        ],
      },
      {
        element: <ProtectedArea role="student" />,
        children: [
          {
            path: 'estudante/interesses',
            lazy: async () => ({
              Component: (await import('@/pages/interests-page')).InterestsPage,
            }),
            handle: { title: 'Meus interesses' },
          },
          {
            path: 'estudante/projetos',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectsPage,
            }),
            handle: { title: 'Meus projetos' },
          },
          {
            path: 'estudante/projetos/novo',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .NewProjectPage,
            }),
            handle: { title: 'Novo projeto' },
          },
          {
            path: 'estudante/projetos/:id',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectPage,
            }),
            handle: { title: 'Projeto' },
          },
          {
            path: 'estudante/projetos/:id/editar',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectPage,
            }),
            handle: { title: 'Editar projeto' },
          },
          {
            path: 'estudante',
            lazy: async () => ({
              Component: (await import('@/pages/account-page'))
                .WorkspaceHomePage,
            }),
            handle: { title: 'Estudante' },
          },
        ],
      },
      {
        element: <ProtectedArea role="professor" />,
        children: [
          {
            path: 'professor/interesses',
            lazy: async () => ({
              Component: (await import('@/pages/interests-page')).InterestsPage,
            }),
            handle: { title: 'Meus interesses' },
          },
          {
            path: 'professor/propostas',
            lazy: async () => ({
              Component: (await import('@/pages/proposal-selection-page'))
                .ProposalSelectionPage,
            }),
            handle: { title: 'Seleção de propostas' },
          },
          {
            path: 'professor/comentarios',
            lazy: async () => ({
              Component: (await import('@/pages/comments-moderation-page'))
                .CommentsModerationPage,
            }),
            handle: { title: 'Comentários' },
          },
          {
            path: 'professor/projetos',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectsPage,
            }),
            handle: { title: 'Projetos orientados' },
          },
          {
            path: 'professor/avaliacoes',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectsPage,
            }),
            handle: { title: 'Avaliações' },
          },
          {
            path: 'professor/projetos/:id',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectPage,
            }),
            handle: { title: 'Projeto' },
          },
          {
            path: 'professor',
            lazy: async () => ({
              Component: (await import('@/pages/account-page'))
                .WorkspaceHomePage,
            }),
            handle: { title: 'Professor' },
          },
        ],
      },
      {
        element: <ProtectedArea role="admin" />,
        children: [
          {
            path: 'admin/interesses',
            lazy: async () => ({
              Component: (await import('@/pages/interests-page')).InterestsPage,
            }),
            handle: { title: 'Manifestações de interesse' },
          },
          {
            path: 'admin/propostas/selecionar',
            lazy: async () => ({
              Component: (await import('@/pages/proposal-selection-page'))
                .ProposalSelectionPage,
            }),
            handle: { title: 'Seleção de propostas' },
          },
          {
            path: 'admin/propostas',
            lazy: async () => ({
              Component: (await import('@/pages/proposals-moderation-page'))
                .ProposalsModerationPage,
            }),
            handle: { title: 'Moderação de propostas' },
          },
          {
            path: 'admin/comentarios',
            lazy: async () => ({
              Component: (await import('@/pages/comments-moderation-page'))
                .CommentsModerationPage,
            }),
            handle: { title: 'Comentários' },
          },
          {
            path: 'admin/projetos',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectsPage,
            }),
            handle: { title: 'Projetos' },
          },
          {
            path: 'admin/projetos/:id',
            lazy: async () => ({
              Component: (await import('@/pages/project-workspace-pages'))
                .WorkspaceProjectPage,
            }),
            handle: { title: 'Projeto' },
          },
          {
            path: 'admin/periodos',
            lazy: async () => ({
              Component: (await import('@/pages/academic-terms-page'))
                .AcademicTermsPage,
            }),
            handle: { title: 'Períodos letivos' },
          },
          {
            path: 'admin',
            lazy: async () => ({
              Component: (await import('@/pages/account-page'))
                .WorkspaceHomePage,
            }),
            handle: { title: 'Administração' },
          },
          {
            path: 'admin/usuarios',
            lazy: async () => ({
              Component: (await import('@/pages/admin-users-page'))
                .AdminUsersPage,
            }),
            handle: { title: 'Usuários' },
          },
        ],
      },
      {
        Component: ProtectedArea,
        children: [
          {
            path: 'perfil',
            lazy: async () => ({
              Component: (await import('@/pages/account-page'))
                .AccountProfilePage,
            }),
            handle: { title: 'Meu perfil' },
          },
        ],
      },
    ],
  },
])
