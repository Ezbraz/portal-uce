import { Link } from 'react-router'
import { PageContainer } from '@/components/page-container'
import { PortalBrand } from '@/components/portal-brand'
import { publicNavigation } from '@/lib/navigation'

export function Footer() {
  return (
    <footer className="border-t bg-card">
      <PageContainer>
        <div className="grid gap-8 py-10 sm:grid-cols-[1fr_auto] sm:items-start sm:py-12">
          <div>
            <PortalBrand />
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-muted-foreground">
              Centro de Informática da Universidade Federal da Paraíba. Portal
              das disciplinas de extensão UCE I, UCE II e UCE III.
            </p>
          </div>
          <nav aria-label="Navegação do rodapé">
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {publicNavigation.map(({ to, label }) => (
                <li key={to}>
                  <Link
                    className="inline-flex min-h-11 items-center rounded-sm text-sm font-medium text-primary hover:underline"
                    to={to}
                  >
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <p className="border-t py-5 text-xs leading-relaxed text-muted-foreground">
          Identidade visual provisória do Portal UCE.
        </p>
      </PageContainer>
    </footer>
  )
}
