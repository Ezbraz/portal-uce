export const publicNavigation = [
  { to: '/', label: 'Início' },
  { to: '/projetos', label: 'Projetos' },
  { to: '/propostas', label: 'Propostas' },
  { to: '/sobre', label: 'Sobre' },
] as const

export const privateAreas = {
  estudante: {
    title: 'Estudante',
    links: [
      { to: '/estudante/projetos', label: 'Meus projetos' },
      { to: '/estudante/interesses', label: 'Meus interesses' },
    ],
  },
  professor: {
    title: 'Professor',
    links: [
      { to: '/professor/projetos', label: 'Projetos orientados' },
      { to: '/professor/avaliacoes', label: 'Avaliações' },
      { to: '/professor/comentarios', label: 'Comentários' },
      { to: '/professor/interesses', label: 'Meus interesses' },
      { to: '/professor/propostas', label: 'Seleção de propostas' },
    ],
  },
  admin: {
    title: 'Administração',
    links: [
      { to: '/admin/projetos', label: 'Projetos' },
      { to: '/admin/periodos', label: 'Períodos letivos' },
      { to: '/admin/comentarios', label: 'Comentários' },
      { to: '/admin/propostas', label: 'Moderação de propostas', end: true },
      { to: '/admin/propostas/selecionar', label: 'Seleção de propostas' },
      { to: '/admin/interesses', label: 'Manifestações de interesse' },
    ],
  },
} as const
