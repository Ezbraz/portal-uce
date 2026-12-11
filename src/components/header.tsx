import { MobileNavigation } from '@/components/mobile-navigation'
import { Navigation } from '@/components/navigation'
import { PageContainer } from '@/components/page-container'
import { PortalBrand } from '@/components/portal-brand'
import { AccountActions } from '@/features/auth/account-actions'
import { publicNavigation } from '@/lib/navigation'

export function Header() {
  return (
    <header className="border-b bg-card">
      <PageContainer className="flex min-h-[4.5rem] items-center justify-between gap-5">
        <PortalBrand />
        <div className="hidden lg:block">
          <Navigation items={publicNavigation} label="Navegação principal" />
        </div>
        <div className="hidden lg:block">
          <AccountActions />
        </div>
        <MobileNavigation items={publicNavigation}>
          {(close) => <AccountActions onNavigate={close} />}
        </MobileNavigation>
      </PageContainer>
    </header>
  )
}
