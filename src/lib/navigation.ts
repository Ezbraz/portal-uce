export const publicNavigation = [
  { to: '/', label: 'Início' },
  { to: '/projetos', label: 'Projetos' },
  { to: '/propostas', label: 'Propostas' },
  { to: '/sobre', label: 'Sobre' },
] as const

export const privateAreas = {
  estudante: {
    title: 'Estudante',
    sections: ['Meus interesses'],
    links: [{ to: '/estudante/projetos', label: 'Meus projetos' }],
  },
  professor: {
    title: 'Professor',
    sections: ['Meus interesses'],
    links: [
      { to: '/professor/projetos', label: 'Projetos orientados' },
      { to: '/professor/avaliacoes', label: 'Avaliações' },
      { to: '/professor/comentarios', label: 'Comentários' },
    ],
  },
  admin: {
    title: 'Administração',
    sections: [],
    links: [
      { to: '/admin/projetos', label: 'Projetos' },
      { to: '/admin/periodos', label: 'Períodos letivos' },
      { to: '/admin/comentarios', label: 'Comentários' },
      { to: '/admin/propostas', label: 'Moderação de propostas' },
    ],
  },
} as const
