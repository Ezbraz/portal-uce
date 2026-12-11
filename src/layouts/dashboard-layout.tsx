import { type ReactNode } from 'react'
import { MobileNavigation } from '@/components/mobile-navigation'
import { Navigation } from '@/components/navigation'
import { PageContainer } from '@/components/page-container'
import { PortalBrand } from '@/components/portal-brand'
import { privateAreas, publicNavigation } from '@/lib/navigation'

// Mount after the session, account status and role have been verified by the route.
export function DashboardLayout({
  role,
  children,
}: {
  role: keyof typeof privateAreas
  children: ReactNode
}) {
  const { title, sections } = privateAreas[role]
  const workspaceSections = (
    <section aria-label={`Seções de ${title}`} className="space-y-3">
      <p className="font-semibold text-primary">Seções previstas</p>
      <ul className="space-y-3 text-sm text-muted-foreground">
        {sections.map((section) => (
          <li key={section}>{section}</li>
        ))}
      </ul>
    </section>
  )
  return (
    <div className="min-h-svh">
      <header className="border-b bg-card">
        <PageContainer className="flex min-h-[4.5rem] items-center justify-between gap-4">
          <PortalBrand />
          <MobileNavigation items={publicNavigation} title={`Área de ${title}`}>
            {() => workspaceSections}
          </MobileNavigation>
        </PageContainer>
      </header>
      <div className="grid lg:min-h-[calc(100svh-4.5rem)] lg:grid-cols-[15rem_minmax(0,1fr)]">
        <aside className="hidden space-y-8 border-r bg-sidebar p-6 lg:block">
          <Navigation
            items={publicNavigation}
            label="Navegação do portal"
            vertical
          />
          {workspaceSections}
        </aside>
        <main id="conteudo" tabIndex={-1} className="min-w-0">
          <PageContainer className="py-10">{children}</PageContainer>
        </main>
      </div>
    </div>
  )
}
