import { createBrowserRouter, redirect } from 'react-router'
import { AuthLayout } from '@/layouts/auth-layout'
import { PublicLayout } from '@/layouts/public-layout'
import { RootLayout, RouteError, RouteLoading } from '@/layouts/root-layout'
import { privateAreas } from '@/lib/navigation'
import { AboutPage } from '@/pages/about-page'
import { AuthPage } from '@/pages/auth-page'
import {
  NewProposalPage,
  ProjectDetailsPage,
  ProjectsPage,
  ProposalDetailsPage,
  ProposalsPage,
} from '@/pages/catalog-pages'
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
          { path: 'entrar', Component: AuthPage, handle: { title: 'Entrar' } },
          {
            path: 'cadastro',
            Component: AuthPage,
            handle: { title: 'Criar conta' },
          },
          {
            path: 'recuperar-senha',
            Component: AuthPage,
            handle: { title: 'Recuperar senha' },
          },
        ],
      },
      ...Object.keys(privateAreas).map((area) => ({
        path: area,
        loader: () => redirect(`/entrar?area=${area}`),
      })),
    ],
  },
])
