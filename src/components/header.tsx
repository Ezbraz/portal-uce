import { LogIn } from 'lucide-react'
import { Link } from 'react-router'
import { MobileNavigation } from '@/components/mobile-navigation'
import { Navigation } from '@/components/navigation'
import { PageContainer } from '@/components/page-container'
import { PortalBrand } from '@/components/portal-brand'
import { Button } from '@/components/ui/button'
import { publicNavigation } from '@/lib/navigation'

export function Header() {
  return (
    <header className="border-b bg-card">
      <PageContainer className="flex min-h-[4.5rem] items-center justify-between gap-5">
        <PortalBrand />
        <div className="hidden lg:block">
          <Navigation items={publicNavigation} label="Navegação principal" />
        </div>
        <Button
          asChild
          variant="outline"
          className="hidden h-11 gap-2 bg-card px-4 font-semibold lg:inline-flex"
        >
          <Link to="/entrar">
            <LogIn aria-hidden="true" /> Entrar
          </Link>
        </Button>
        <MobileNavigation items={publicNavigation}>
          {(close) => (
            <Button asChild className="h-11 justify-start gap-2 px-3">
              <Link to="/entrar" onClick={close}>
                <LogIn aria-hidden="true" /> Entrar
              </Link>
            </Button>
          )}
        </MobileNavigation>
      </PageContainer>
    </header>
  )
}
