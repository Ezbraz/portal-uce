import type { PublicProject, PublicProposal } from '@/types/public-content'

// Fictional records for the initial layout. Keep this source separate from future API queries.
export const demoProjects = [
  {
    id: 'mapas-acessiveis',
    title: 'Mapas acessíveis para a comunidade',
    description:
      'Uma proposta de mapas digitais com informações de acessibilidade para facilitar os deslocamentos pelo bairro.',
    discipline: 'uce-i',
    topic: 'Acessibilidade',
  },
  {
    id: 'oficinas-digitais',
    title: 'Oficinas de letramento digital',
    description:
      'Atividades práticas para ajudar a comunidade a usar ferramentas digitais no cotidiano com mais autonomia.',
    discipline: 'uce-ii',
    topic: 'Educação',
  },
  {
    id: 'biblioteca-comunitaria',
    title: 'Catálogo para uma biblioteca comunitária',
    description:
      'Uma ferramenta simples para organizar acervos e facilitar a consulta de livros por leitores e voluntários.',
    discipline: 'uce-iii',
    topic: 'Cultura',
  },
] satisfies PublicProject[]

export const demoProposals = [
  {
    id: 'oficina-seguranca-digital',
    title: 'Oficina de segurança digital',
    description:
      'Uma oficina comunitária sobre como reconhecer mensagens suspeitas e proteger contas online.',
    kind: 'topic_suggestion',
    status: 'available',
  },
  {
    id: 'agenda-comunitaria',
    title: 'Agenda pública para atividades do bairro',
    description:
      'Uma ferramenta leve para reunir oficinas, encontros e eventos de espaços comunitários.',
    kind: 'project_service_request',
    status: 'under_evaluation',
  },
] satisfies PublicProposal[]
