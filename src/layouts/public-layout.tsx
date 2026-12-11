import { Outlet } from 'react-router'

export function PublicLayout() {
  return (
    <main className="mx-auto flex min-h-svh max-w-3xl flex-col justify-center px-6 py-12">
      <Outlet />
    </main>
  )
}
