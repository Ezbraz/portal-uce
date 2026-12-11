export const publicNavigation = [
  { to: '/', label: 'Início' },
  { to: '/projetos', label: 'Projetos' },
  { to: '/propostas', label: 'Propostas' },
  { to: '/sobre', label: 'Sobre' },
] as const

export const privateAreas = {
  estudante: {
    title: 'Estudante',
    sections: ['Meus projetos', 'Meus interesses'],
  },
  professor: {
    title: 'Professor',
    sections: ['Projetos para avaliação', 'Meus interesses'],
  },
  admin: {
    title: 'Administração',
    sections: ['Usuários', 'Projetos', 'Moderação'],
  },
} as const
