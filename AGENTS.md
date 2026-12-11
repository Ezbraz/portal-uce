# Portal UCE

## Contexto

O Portal UCE é o portal web do Centro de Informática da Universidade Federal da Paraíba (CI/UFPB) para divulgar projetos de extensão e permitir a interação nas disciplinas UCE I, UCE II e UCE III.

Os perfis previstos são visitante, estudante, professor e administrador.

## Escopo do MVP

1. Catálogo público de projetos.
2. Cadastro, revisão e publicação de projetos.
3. Gerenciamento de usuários e permissões.
4. Comentários moderados.
5. Mural de propostas.
6. Manifestação de interesse e seleção de propostas.

A etapa inicial cobre a estrutura do projeto e as ferramentas de desenvolvimento. Implemente cada módulo quando a tarefa correspondente definir seu escopo.

## Stack

- React, Vite, TypeScript e React Router para a aplicação web.
- Tailwind CSS e shadcn/ui para a interface, com ícones Lucide.
- React Hook Form e Zod para formulários e validação.
- Supabase Auth, PostgreSQL, Storage e Row Level Security (RLS) para autenticação, dados e arquivos.
- Vercel como plataforma prevista de hospedagem.
- npm, ESLint e Prettier para instalação, análise estática e formatação.

## Regras fundamentais

- Mantenha páginas, layouts, componentes, hooks, serviços e tipos compartilhados em seus respectivos diretórios em `src/`. Coloque regras de domínio nas pastas correspondentes de `src/features/`.
- Reutilize os componentes de `src/components/ui/` e preserve a navegação por teclado, o foco visível e a semântica da interface.
- Valide dados de entrada e aplique permissões no Supabase. Para dados expostos pela API, configure RLS e políticas de acesso de menor privilégio. Trate controles de interface como parte da experiência do usuário.
- Registre alterações de schema e políticas de acesso em migrações versionadas em `supabase/migrations/`. Documente decisões técnicas em `docs/`.
- Use apenas a URL e a chave publicável do Supabase no frontend. Mantenha chaves secretas, `service_role`, tokens e arquivos de ambiente privados fora do frontend e do versionamento. Registre nomes de variáveis em `.env.example` com valores vazios.
- Versione `package-lock.json` e use `npm ci` para reproduzir instalações. Valide alterações com `npm run lint`, `npm run typecheck`, `npm run format:check` e `npm run build`.
- Execute deploys e alterações em ambientes remotos apenas quando solicitados.
