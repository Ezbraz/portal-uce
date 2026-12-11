import { ArrowLeft } from 'lucide-react'
import { Link, Outlet } from 'react-router'
import { PageContainer } from '@/components/page-container'
import { PortalBrand } from '@/components/portal-brand'

export function AuthLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <header className="border-b bg-card">
        <PageContainer className="flex min-h-[4.5rem] flex-wrap items-center justify-between gap-x-4 py-2">
          <PortalBrand />
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-sm text-sm font-semibold text-primary hover:underline"
          >
            <ArrowLeft className="size-4" aria-hidden="true" /> Voltar ao portal
          </Link>
        </PageContainer>
      </header>
      <main
        id="conteudo"
        tabIndex={-1}
        className="grid flex-1 place-items-center px-5 py-12"
      >
        <div className="w-full max-w-lg rounded-2xl border bg-card p-6 shadow-surface sm:p-9">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
