# Rastreabilidade de requisitos

O ART_01 organiza os requisitos nos intervalos abaixo. A rastreabilidade fica no nível de módulos até o recebimento da especificação individual completa.

| Intervalo oficial               | Módulo                           | Base existente e pendências                                                                                                                                                                              |
| ------------------------------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-001, RF-003, RF-004 e RF-005 | Listagem e consulta do catálogo  | Catálogo público com busca, filtros, contagem, ordenação e paginação.                                                                                                                                    |
| RF-002 e RF-006                 | Detalhes do projeto              | Versão aprovada, equipe publicada e materiais conforme as políticas do Storage.                                                                                                                          |
| RF-007                          | Cadastro                         | Estudante aprovado cria projeto com disciplina, período e orientador.                                                                                                                                    |
| RF-008 e RF-009                 | Validação e rascunhos            | Salvamento parcial e validação obrigatória ao enviar.                                                                                                                                                    |
| RF-010 a RF-012                 | Envio e avaliação                | Submissão, publicação após aprovação e ajustes com justificativa e reenvio.                                                                                                                              |
| RF-013 a RF-015                 | Revisões                         | Abertura de revisão, preservação da versão pública e publicação por aprovação, incluindo intervenção administrativa.                                                                                     |
| RF-016                          | Materiais                        | Parcial. Links HTTPS e associações implementados. Upload mediado de imagens e documentos previsto na etapa 10.                                                                                           |
| RF-017                          | Situação                         | Painéis mostram rascunho, avaliação, ajustes, publicação e atualização pendente.                                                                                                                         |
| RF-018 a RF-023                 | Contas e permissões              | Cadastro de estudantes, confirmação, login, recuperação, áreas protegidas e gestão administrativa implementados. O convite privilegiado continua manual e a homologação na stack completa está pendente. |
| RF-024 a RF-027                 | Comentários                      | Ingresso mediado por servidor, moderação e projeção pública. O gateway antiabuso e a interface ainda precisam ser implementados.                                                                         |
| RF-028 a RF-032                 | Mural de propostas               | Dois tipos de proposta, moderação, projeção pública e contatos privados. O gateway antiabuso e o mural ainda precisam ser implementados.                                                                 |
| RF-033 a RF-039                 | Interesse e seleção de propostas | Registro de interesse sem duplicatas, consulta autorizada, seleção, vínculo com projeto e etapas de desenvolvimento. Os fluxos de interface ainda precisam ser implementados.                            |

Consulte o [modelo de dados](./DATABASE.md) e a [matriz de permissões](./PERMISSIONS.md) para conhecer a cobertura técnica atual.

O RF-020 permanece parcial quanto à criação de professores e administradores. A promoção usa a RPC autorizada depois do convite pelo Dashboard e da verificação da identidade. [Procedimento de autenticação e convite](./AUTHENTICATION.md)

Consulte [CATALOG.md](./CATALOG.md) para as consultas e a homologação da etapa 05.

Consulte [PROJECT_WORKFLOW.md](./PROJECT_WORKFLOW.md) para a homologação dos RF-007 a RF-017.
