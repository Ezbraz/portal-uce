import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { Breadcrumbs } from '@/components/breadcrumbs'
import { PageContainer } from '@/components/page-container'
import { PageHeader } from '@/components/page-header'
import { Button } from '@/components/ui/button'

export function AboutPage() {
  return (
    <PageContainer className="py-9 sm:py-12">
      <Breadcrumbs items={[{ label: 'Início', to: '/' }, { label: 'Sobre' }]} />
      <PageHeader
        title="Sobre o Portal UCE"
        description="O Portal UCE reúne iniciativas de extensão do Centro de Informática da Universidade Federal da Paraíba nas disciplinas UCE I, UCE II e UCE III."
      />
      <section
        aria-labelledby="extensao"
        className="mt-8 max-w-2xl border-t pt-7"
      >
        <h2
          id="extensao"
          className="text-2xl font-semibold tracking-tight text-primary"
        >
          Extensão e comunidade
        </h2>
        <p className="mt-3 leading-relaxed text-muted-foreground">
          A extensão aproxima a universidade da comunidade. No portal,
          visitantes podem conhecer projetos e explorar sugestões de temas e
          solicitações de projetos ou serviços no mural de propostas.
        </p>
        <Button asChild className="mt-6 h-11 gap-2 px-4">
          <Link to="/projetos">
            Explorar projetos <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </section>
    </PageContainer>
  )
}
