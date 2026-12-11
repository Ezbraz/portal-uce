import type { PublicProposal } from '@/types/public-content'

// Fictional proposals for the initial mural layout.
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
