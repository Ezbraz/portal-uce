import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import { PageContainer } from '@/components/page-container'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <PageContainer className="py-14 sm:py-20">
      <PageHeader
        eyebrow="Erro 404"
        title="Página não encontrada"
        description="Verifique o endereço ou volte ao início para continuar navegando."
      />
      <Button asChild className="mt-7 h-11 gap-2 px-4">
        <Link to="/">
          <ArrowLeft aria-hidden="true" /> Voltar ao início
        </Link>
      </Button>
    </PageContainer>
  )
}
