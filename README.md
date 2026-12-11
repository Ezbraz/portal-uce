# Portal UCE

Portal web do Centro de Informática da Universidade Federal da Paraíba (CI/UFPB) para divulgação e interação com projetos de extensão das disciplinas UCE I, UCE II e UCE III.

## Instalação e execução

Use Node.js 22.22 ou superior na linha 22, ou Node.js 24 ou superior, com npm 10 ou superior. A configuração foi validada com Node.js 24.

```sh
npm ci
npm run dev
```

Abra `http://localhost:5173`. Se a porta estiver ocupada, use o endereço exibido pelo Vite.

## Variáveis de ambiente

A página inicial funciona sem Supabase. Para usar o cliente tipado em `src/services/supabase.ts`, copie `.env.example` para `.env.local` e preencha `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` com os valores públicos do projeto Supabase. No PowerShell, use `Copy-Item .env.example .env.local`. O cliente é criado sob demanda e informa quando faltam variáveis. Use a chave no formato `sb_publishable_…`.

O Vite inclui as variáveis `VITE_*` usadas no código entregue ao navegador. Mantenha chaves secretas, tokens administrativos e a chave `service_role` fora do frontend e dos arquivos versionados. As migrations controlam o acesso por RLS, grants e operações protegidas.

## Banco de dados

Consulte o [modelo e procedimento de migrations](docs/DATABASE.md), a [matriz de permissões](docs/PERMISSIONS.md), a [rastreabilidade por módulos](docs/REQUIREMENTS.md) e o [progresso](docs/PROGRESS.md).

## Interface

O [sistema visual](docs/DESIGN_SYSTEM.md) documenta os tokens, os componentes e as rotas. O catálogo e o mural consultam exemplos demonstrativos isolados em `src/fixtures/` nesta etapa.

## Comandos

| Comando                | Uso                                                           |
| ---------------------- | ------------------------------------------------------------- |
| `npm run dev`          | Inicia o servidor de desenvolvimento.                         |
| `npm run lint`         | Verifica o código com ESLint.                                 |
| `npm run lint:fix`     | Aplica as correções automáticas do ESLint.                    |
| `npm run typecheck`    | Verifica a aplicação e a configuração do Vite com TypeScript. |
| `npm run format`       | Formata os arquivos com Prettier.                             |
| `npm run format:check` | Verifica a formatação.                                        |
| `npm run build`        | Verifica os tipos e gera o build em `dist/`.                  |
| `npm run preview`      | Serve o build localmente após `npm run build`.                |

## Estrutura

| Caminho                | Responsabilidade                                                            |
| ---------------------- | --------------------------------------------------------------------------- |
| `src/components/`      | Componentes compartilhados, com primitivas do shadcn/ui em `ui/`.           |
| `src/pages/`           | Páginas associadas às rotas.                                                |
| `src/layouts/`         | Layouts compartilhados entre páginas.                                       |
| `src/hooks/`           | Hooks reutilizáveis.                                                        |
| `src/services/`        | Integrações com serviços externos.                                          |
| `src/types/`           | Tipos compartilhados.                                                       |
| `src/features/`        | Código organizado por funcionalidade quando os módulos forem implementados. |
| `src/lib/`             | Utilitários compartilhados.                                                 |
| `src/router.tsx`       | Configuração das rotas.                                                     |
| `supabase/migrations/` | Migrações SQL e políticas de acesso do Supabase.                            |
| `docs/`                | Documentação técnica.                                                       |

O alias `@/` aponta para `src/`. O Tailwind CSS 4 é integrado pelo plugin do Vite, e o shadcn/ui usa a configuração em `components.json`.
