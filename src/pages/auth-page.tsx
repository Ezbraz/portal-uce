import { LockKeyhole } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { PageHeader } from '@/components/page-header'
import { privateAreas } from '@/lib/navigation'

const authPages = [
  {
    to: '/entrar',
    label: 'Entrar',
    description:
      'O acesso com conta do portal será disponibilizado na etapa de autenticação.',
  },
  {
    to: '/cadastro',
    label: 'Criar conta',
    description:
      'A abertura de contas para estudantes será disponibilizada na etapa de autenticação.',
  },
  {
    to: '/recuperar-senha',
    label: 'Recuperar senha',
    description:
      'A recuperação de acesso será disponibilizada com as contas do portal.',
  },
]

export function AuthPage() {
  const { pathname } = useLocation()
  const [params] = useSearchParams()
  const page = authPages.find(({ to }) => to === pathname) ?? authPages[0]
  const area = params.get('area')
  const areaTitle = Object.entries(privateAreas).find(
    ([route]) => route === area,
  )?.[1].title
  return (
    <>
      <span className="mb-5 grid size-11 place-items-center rounded-lg bg-blue-soft text-primary">
        <LockKeyhole className="size-5" aria-hidden="true" />
      </span>
      <PageHeader title={page.label} description={page.description} />
      {areaTitle && (
        <p className="mt-5 rounded-lg bg-blue-soft p-3 text-sm font-medium text-primary">
          A área {areaTitle} requer uma conta autorizada e ainda está
          indisponível.
        </p>
      )}
      <nav aria-label="Opções de acesso" className="mt-6 border-t pt-4">
        <ul className="flex flex-wrap gap-x-4">
          {authPages
            .filter(({ to }) => to !== page.to)
            .map(({ to, label }) => (
              <li key={to}>
                <Link
                  to={to}
                  className="inline-flex min-h-11 items-center rounded text-sm font-semibold text-secondary hover:underline"
                >
                  {label}
                </Link>
              </li>
            ))}
        </ul>
      </nav>
    </>
  )
}
