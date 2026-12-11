# Rastreabilidade de requisitos

O ART_01 organiza os requisitos nos intervalos abaixo. A rastreabilidade usa a numeração individual fornecida pelo solicitante e mantém os demais requisitos agrupados por módulo.

A [matriz de aceitação individual](./ACCEPTANCE_MATRIX.md) reúne os 39 identificadores e diferencia implementação, simulação, validação real e bloqueios. Os requisitos cujo texto individual ainda não consta do material disponível mantêm a rastreabilidade pelo grupo correspondente.

| Intervalo oficial               | Módulo                          | Base existente e pendências                                                                                                                                                                              |
| ------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| RF-001, RF-003, RF-004 e RF-005 | Listagem e consulta do catálogo | Catálogo público com busca, filtros, contagem, ordenação e paginação.                                                                                                                                    |
| RF-002                          | Detalhes do projeto             | Versão aprovada e equipe publicada.                                                                                                                                                                      |
| RF-006                          | Materiais públicos              | Galeria com ampliação, documentos e links da versão aprovada. Homologação pelo Storage real pendente.                                                                                                    |
| RF-007                          | Cadastro                        | Estudante aprovado cria projeto com disciplina, período e orientador.                                                                                                                                    |
| RF-008 e RF-009                 | Validação e rascunhos           | Salvamento parcial e validação obrigatória ao enviar.                                                                                                                                                    |
| RF-010 a RF-012                 | Envio e avaliação               | Submissão, publicação após aprovação e ajustes com justificativa e reenvio.                                                                                                                              |
| RF-013 a RF-015                 | Revisões                        | Abertura de revisão, preservação da versão pública e de seus materiais e publicação por aprovação, incluindo intervenção administrativa.                                                                 |
| RF-016                          | Materiais                       | Inclusão, substituição e remoção implementadas para arquivos, com mediação de servidor. Links HTTPS e associações por versão preservados. Homologação na stack completa pendente.                        |
| RF-017                          | Situação                        | Painéis mostram rascunho, avaliação, ajustes, publicação e atualização pendente.                                                                                                                         |
| RF-018 a RF-023                 | Contas e permissões             | Cadastro de estudantes, confirmação, login, recuperação, áreas protegidas e gestão administrativa implementados. O convite privilegiado continua manual e a homologação na stack completa está pendente. |
| RF-024                          | Envio de comentários            | Formulário público com nome e texto em projetos publicados e ingresso mediado pela Edge Function.                                                                                                        |
| RF-025                          | Estado inicial do comentário    | O banco registra cada envio aceito como pendente.                                                                                                                                                        |
| RF-026                          | Moderação de comentários        | Professor responsável e administrador aprovam ou rejeitam pela RPC autorizada.                                                                                                                           |
| RF-027                          | Consulta de comentários         | Listagem pública paginada consulta somente a projeção de comentários aprovados.                                                                                                                          |
| RF-028                          | Envio de propostas              | Formulário público com dois fluxos por tipo e ingresso pela Edge Function.                                                                                                                               |
| RF-029                          | Estado inicial                  | O banco registra cada proposta recebida como pendente.                                                                                                                                                   |
| RF-030                          | Moderação                       | Administradores aprovados aprovam ou rejeitam propostas pendentes pela RPC autorizada.                                                                                                                   |
| RF-031                          | Mural público                   | Propostas aprovadas com tipo, descrição e situação de desenvolvimento, busca, filtros e paginação.                                                                                                       |
| RF-032                          | Detalhes públicos               | Consulta de propostas aprovadas pela view que exclui dados privados de contato.                                                                                                                          |
| RF-033                          | Manifestação de interesse       | Estudantes e professores aprovados podem registrar interesse em propostas aprovadas.                                                                                                                     |
| RF-034                          | Interesses próprios             | O banco registra autor e data. Estudantes e professores consultam os próprios interesses.                                                                                                                |
| RF-035                          | Consulta administrativa         | Administradores aprovados podem consultar manifestações de interesse.                                                                                                                                    |
| RF-036                          | Seleção por professor           | Professores podem vincular propostas disponíveis a projetos sob sua responsabilidade.                                                                                                                    |
| RF-037                          | Seleção administrativa          | Administradores aprovados podem selecionar propostas para projetos em toda a base.                                                                                                                       |
| RF-038                          | Vínculo e avanço                | A seleção vincula o projeto e muda a situação para Em avaliação. O avanço usa transições autorizadas.                                                                                                    |
| RF-039                          | Situação pública                | O mural exibe Disponível, Em avaliação, Em desenvolvimento e Concluída.                                                                                                                                  |

Consulte o [modelo de dados](./DATABASE.md) e a [matriz de permissões](./PERMISSIONS.md) para conhecer a cobertura técnica atual.

O RF-020 permanece parcial quanto à criação de professores e administradores. A promoção usa a RPC autorizada depois do convite pelo Dashboard e da verificação da identidade. [Procedimento de autenticação e convite](./AUTHENTICATION.md)

A homologação do RF-024 ao RF-027 na stack completa e as medidas complementares para abertura pública continuam pendentes. [Comentários e moderação](./COMMENTS.md)

A homologação do RF-028 ao RF-032 na stack completa e a validação institucional dos dados de contato continuam pendentes. [Mural de propostas](./PROPOSALS.md)

A homologação dos RF-033 a RF-039 na stack completa permanece pendente. [Interesse, seleção e desenvolvimento](./INTERESTS_AND_SELECTION.md)

Consulte [MATERIALS.md](./MATERIALS.md) para o limite de 5 MB, as restrições de visualização e o roteiro de homologação do RF-016.

A etapa 11 refinou os painéis, navegação e formulários dos módulos já implementados. A auditoria com axe-core e Chromium complementa os testes de fluxo, mantendo pendente a homologação integrada. [Revisão visual e acessibilidade](./UI_UX_REVIEW.md)

Consulte [CATALOG.md](./CATALOG.md) para as consultas e a homologação da etapa 05.

Consulte [PROJECT_WORKFLOW.md](./PROJECT_WORKFLOW.md) para a homologação dos RF-007 a RF-017.
