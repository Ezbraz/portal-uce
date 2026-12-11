# Progresso do Portal UCE

| Etapa | Cronograma oficial                | Situação                                                                                                                                    |
| ----- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 01    | Inicialização do projeto          | Concluída. Scaffold, ferramentas e página inicial.                                                                                          |
| 02    | Banco de dados e migrations       | Infraestrutura entregue com correções da auditoria 02.1. Seis migrations aplicadas no Supabase remoto, conforme informado pelo solicitante. |
| 03    | Identidade visual e layout        | Entregue. Sistema visual provisório, componentes, layouts e navegação com conteúdo demonstrativo.                                           |
| 04    | Autenticação e usuários           | Pendente.                                                                                                                                   |
| 05    | Catálogo público                  | Pendente.                                                                                                                                   |
| 06    | Cadastro e publicação de projetos | Pendente.                                                                                                                                   |
| 07    | Comentários                       | Pendente.                                                                                                                                   |
| 08    | Mural de propostas                | Pendente.                                                                                                                                   |
| 09    | Interesse e seleção               | Pendente.                                                                                                                                   |
| 10    | Imagens e documentos              | Pendente.                                                                                                                                   |
| 11    | Refinamento visual                | Pendente.                                                                                                                                   |
| 12    | Testes e auditoria                | Pendente.                                                                                                                                   |
| 13    | Deploy e documentação             | Pendente.                                                                                                                                   |

## Validação do banco

- Na etapa 02, as cinco migrations iniciais e 48 verificações SQL passaram em PostgreSQL 17.5 embarcado via PGlite.
- Na etapa 02.1, as seis migrations e 59 verificações SQL passaram no mesmo ambiente. Os schemas gerenciados de Auth e Storage foram simulados. As fixtures de teste foram revertidas e o seed demonstrativo foi aplicado duas vezes na base isolada.
- Na etapa 03, o solicitante confirmou a aplicação bem-sucedida das seis migrations no Supabase remoto.
- O daemon Docker estava indisponível. Permanecem pendentes a validação pela CLI na stack local completa, os testes HTTP de Auth, PostgREST e Storage e os testes de concorrência em sessões simultâneas. A checagem da função do Storage no ambiente remoto está descrita em [DATABASE.md](./DATABASE.md).

## Validação visual da etapa 03

- A página inicial e o layout de acesso foram verificados no Chrome em 375, 768, 1024 e 1440 px, sem overflow horizontal. O layout do painel foi verificado nas mesmas larguras em uma prévia isolada.
- O teste de navegação verificou o menu móvel por teclado, foco, busca e filtro demonstrativos, página 404 e redirecionamento das três áreas privadas.
- O axe-core não apontou violações das regras automatizadas WCAG A e AA executadas na inicial, no catálogo, no mural e em Entrar. O console ficou sem erros ou avisos na rodada final.
