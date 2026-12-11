# Progresso do Portal UCE

| Etapa | Cronograma oficial                | Situação                                                                                                          |
| ----- | --------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| 01    | Inicialização do projeto          | Concluída. Scaffold, ferramentas e página inicial.                                                                |
| 02    | Banco de dados e migrations       | Infraestrutura entregue com correções da auditoria 02.1. A validação na stack completa do Supabase está pendente. |
| 03    | Identidade visual e layout        | Pendente.                                                                                                         |
| 04    | Autenticação e usuários           | Pendente.                                                                                                         |
| 05    | Catálogo público                  | Pendente.                                                                                                         |
| 06    | Cadastro e publicação de projetos | Pendente.                                                                                                         |
| 07    | Comentários                       | Pendente.                                                                                                         |
| 08    | Mural de propostas                | Pendente.                                                                                                         |
| 09    | Interesse e seleção               | Pendente.                                                                                                         |
| 10    | Imagens e documentos              | Pendente.                                                                                                         |
| 11    | Refinamento visual                | Pendente.                                                                                                         |
| 12    | Testes e auditoria                | Pendente.                                                                                                         |
| 13    | Deploy e documentação             | Pendente.                                                                                                         |

## Validação do banco

- Na etapa 02, as cinco migrations iniciais e 48 verificações SQL passaram em PostgreSQL 17.5 embarcado via PGlite.
- Na etapa 02.1, as seis migrations e 59 verificações SQL passaram no mesmo ambiente. Os schemas gerenciados de Auth e Storage foram simulados. As fixtures de teste foram revertidas e o seed demonstrativo foi aplicado duas vezes na base isolada.
- O daemon Docker estava indisponível. Permanecem pendentes a validação pela CLI na stack local completa, os testes HTTP de Auth, PostgREST e Storage e os testes de concorrência em sessões simultâneas. A checagem da função do Storage no ambiente remoto está descrita em [DATABASE.md](./DATABASE.md).
