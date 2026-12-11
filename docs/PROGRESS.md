# Progresso do Portal UCE

As etapas 01 e 02 correspondem às solicitações registradas. Os títulos das etapas 03 a 13 são uma proposta de acompanhamento até que o cronograma oficial seja fornecido.

| Etapa | Escopo                                  | Situação                                                                                    |
| ----- | --------------------------------------- | ------------------------------------------------------------------------------------------- |
| 01    | Inicialização e configuração estrutural | Concluída. Scaffold, ferramentas e página inicial.                                          |
| 02    | Banco de dados e segurança              | Infraestrutura implementada em `develop`. Validação da stack completa do Supabase pendente. |
| 03    | Autenticação e perfil                   | Pendente. Cadastro, sessão, recuperação e dados próprios.                                   |
| 04    | Catálogo público                        | Pendente. Listagem, busca, filtros e detalhamento.                                          |
| 05    | Cadastro de projetos                    | Pendente. Fluxo do estudante, membros e materiais.                                          |
| 06    | Revisão e publicação                    | Pendente. Fila de avaliação, ajustes e publicação.                                          |
| 07    | Gerenciamento de usuários e permissões  | Pendente. Fluxo administrativo, convites e aprovação.                                       |
| 08    | Comentários moderados                   | Pendente. Formulário protegido, fila e apresentação.                                        |
| 09    | Mural e moderação de propostas          | Pendente. Formulários protegidos, fila e mural público.                                     |
| 10    | Manifestações de interesse              | Pendente. Registro, consulta própria e tela administrativa.                                 |
| 11    | Seleção e acompanhamento de propostas   | Pendente. Associação, acompanhamento e conclusão.                                           |
| 12    | Integração e homologação                | Pendente. Testes de ponta a ponta, acessibilidade e revisão de privacidade.                 |
| 13    | Publicação e operação                   | Pendente. Supabase, Vercel e procedimentos operacionais mediante autorização.               |

## Validação da etapa 02

- As cinco migrations foram executadas em PostgreSQL 17.5 embarcado via PGlite. Os schemas gerenciados de Auth e Storage foram representados por fixtures locais. As 48 verificações SQL passaram, com rollback. O seed demonstrativo foi aplicado duas vezes na base isolada.
- Lint, checagem de tipos, formatação e build passaram. O teste do cliente confirmou o erro sob demanda quando faltam variáveis e a rejeição de uma chave inválida antes de empacotar o código.
- O daemon Docker estava indisponível. Permanecem pendentes a aplicação pela CLI na stack local completa, a verificação dos serviços Auth, PostgREST e Storage via HTTP e os testes de concorrência em sessões reais simultâneas.
- Nenhuma migration foi aplicada em ambiente remoto. A aplicação em homologação depende do procedimento de [DATABASE.md](./DATABASE.md).
