import { useEffect, useRef } from 'react'
import { Outlet, useLocation, useMatches, useNavigation } from 'react-router'
import { ErrorState, LoadingState } from '@/components/content-states'
import { PageContainer } from '@/components/page-container'

export function RootLayout() {
  const { pathname } = useLocation()
  const previousPath = useRef(pathname)
  const matches = useMatches()
  const { state: navigation } = useNavigation()
  const title = (matches.at(-1)?.handle as { title?: string } | undefined)
    ?.title

  useEffect(() => {
    document.title = title ? `${title} | Portal UCE` : 'Portal UCE | CI/UFPB'
  }, [title])

  useEffect(() => {
    if (previousPath.current === pathname) return
    previousPath.current = pathname
    window.scrollTo(0, 0)
    const main = document.getElementById('conteudo')
    if (!main) return

    const focusMain = () => main.focus({ preventScroll: true })
    const hiddenAncestor = main.closest('[aria-hidden="true"]')
    if (!hiddenAncestor) {
      focusMain()
      return
    }

    // A closing mobile dialog temporarily hides the page from assistive technology.
    let frame = 0
    const observer = new MutationObserver(() => {
      if (main.closest('[aria-hidden="true"]')) return
      observer.disconnect()
      frame = requestAnimationFrame(focusMain)
    })
    observer.observe(hiddenAncestor, {
      attributes: true,
      attributeFilter: ['aria-hidden'],
    })
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [pathname])

  return (
    <>
      <a
        href="#conteudo"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-60 focus:rounded-lg focus:bg-card focus:px-4 focus:py-3 focus:font-semibold focus:text-primary"
      >
        Ir para o conteúdo
      </a>
      <span role="status" className="sr-only">
        {navigation === 'loading' ? 'Carregando página…' : ''}
      </span>
      <Outlet />
    </>
  )
}

export function RouteLoading() {
  return (
    <main id="conteudo" tabIndex={-1}>
      <LoadingState />
    </main>
  )
}

export function RouteError() {
  return (
    <main id="conteudo" tabIndex={-1}>
      <PageContainer className="py-12">
        <ErrorState
          title="Não foi possível abrir esta página"
          description="Tente carregar a página novamente."
          onRetry={() => window.location.reload()}
        />
      </PageContainer>
    </main>
  )
}
