import { Outlet } from 'react-router'
import { Footer } from '@/components/footer'
import { Header } from '@/components/header'

export function PublicLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <Header />
      <main id="conteudo" tabIndex={-1} className="min-w-0 flex-1">
        <Outlet />
      </main>
      <Footer />
    </div>
  )
}
