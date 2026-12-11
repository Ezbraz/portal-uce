# Rastreabilidade de requisitos

O repositório não contém a especificação oficial dos RF-001 a RF-039. A tabela associa provisoriamente os identificadores aos comportamentos descritos nas etapas 01 e 02 e ao escopo do MVP. A correspondência numérica e as decisões indicadas devem ser revisadas com a coordenação antes de usar esta tabela como critério de aceite.

**Base entregue** indica que existe configuração, restrição de banco ou operação SQL na etapa atual. **Parcial** indica que há um fundamento, com trabalho restante explicitado. **Pendente** indica que o comportamento ainda depende de implementação ou decisão. Nenhum módulo de interface de negócio é considerado entregue.

| RF     | Associação provisória                      | Situação e evidência                                                                                              |
| ------ | ------------------------------------------ | ----------------------------------------------------------------------------------------------------------------- |
| RF-001 | Abertura do portal público                 | Base entregue. Rota institucional em `src/pages/home-page.tsx`.                                                   |
| RF-002 | Catálogo de projetos divulgados            | Parcial. View `published_projects`. Interface do catálogo pendente.                                               |
| RF-003 | Busca de projetos                          | Pendente. Definir busca, campos e ordenação.                                                                      |
| RF-004 | Filtro por disciplina                      | Parcial. Relação com `disciplines` disponível. Filtro de interface pendente.                                      |
| RF-005 | Filtro por período letivo                  | Parcial. Relação com `academic_terms` disponível. Calendário e filtro pendentes.                                  |
| RF-006 | Detalhamento de projeto                    | Parcial. Projeção pública e materiais disponíveis no banco. Página pendente.                                      |
| RF-007 | Consulta de materiais publicados           | Parcial. Projeção, bucket e políticas. Teste Storage HTTP e interface pendentes.                                  |
| RF-008 | Cadastro espontâneo de estudantes          | Parcial. Trigger cria perfil pendente. Fluxo de cadastro pendente.                                                |
| RF-009 | Entrada e saída de sessão                  | Parcial. SDK e configuração do Auth local. Interface e testes de sessão pendentes.                                |
| RF-010 | Recuperação de acesso                      | Pendente. Fluxo de recuperação, redirecionamentos e interface.                                                    |
| RF-011 | Atualização dos dados próprios             | Parcial. Grants de coluna e RLS. Formulário e validação acadêmica pendentes.                                      |
| RF-012 | Aprovação de estudante                     | Parcial. RPC `set_account_access`. Triagem e tela administrativa pendentes.                                       |
| RF-013 | Cadastro autorizado de professor           | Parcial. Procedimento de convite e promoção. Automação administrativa pendente.                                   |
| RF-014 | Cadastro autorizado de administrador       | Parcial. Bootstrap e RPC administrativa. Fluxo institucional e política de MFA pendentes.                         |
| RF-015 | Desativação e controle de permissões       | Base entregue. Perfil, RLS e RPCs bloqueiam operações de contas desativadas. Administração de interface pendente. |
| RF-016 | Criar projeto acadêmico                    | Parcial. RPC `create_project`. Formulário e seleção de disciplina, período e professor pendentes.                 |
| RF-017 | Vínculo de participantes e permissões      | Parcial. `project_members` e RPC `set_project_member`. Gestão em interface pendente.                              |
| RF-018 | Edição de rascunho autorizado              | Parcial. RPC `save_project_version`. Editor pendente.                                                             |
| RF-019 | Anexar materiais                           | Parcial. Metadados, bucket e validação de registro. Gateway de upload e interface pendentes.                      |
| RF-020 | Enviar para avaliação                      | Parcial. Requisitos obrigatórios e transição em `submit_project_version`. Interface pendente.                     |
| RF-021 | Consultar fila de avaliação                | Parcial. RLS de versões para responsáveis e administradores. Fila de interface pendente.                          |
| RF-022 | Solicitar ajustes                          | Parcial. Parecer e decisão em `review_project_version`. Interface pendente.                                       |
| RF-023 | Reenviar versão ajustada                   | Parcial. Reenvio com novo token. Interface e notificação pendentes.                                               |
| RF-024 | Aprovar e publicar projeto                 | Parcial. Aprovação atômica e catálogo derivado. Operação na interface pendente.                                   |
| RF-025 | Manter publicação durante atualização      | Base entregue. Versão publicada preservada durante revisão.                                                       |
| RF-026 | Enviar comentário como visitante           | Parcial. RPC de ingresso pendente de gateway antiabuso e formulário.                                              |
| RF-027 | Moderar comentários                        | Parcial. RPC com autorização do responsável ou administrador. Interface pendente.                                 |
| RF-028 | Exibir apenas comentários aprovados        | Parcial. View `published_project_comments`. Renderização pendente.                                                |
| RF-029 | Enviar sugestão de tema                    | Parcial. Tipo e RPC de ingresso. Gateway antiabuso e formulário pendentes.                                        |
| RF-030 | Enviar solicitação de projeto ou serviço   | Parcial. Tipo e RPC de ingresso. Gateway antiabuso e formulário pendentes.                                        |
| RF-031 | Proteger dados de contato                  | Base entregue. Tabela privada, RLS e projeção sem contato. Retenção precisa de validação.                         |
| RF-032 | Moderar propostas                          | Parcial. RPC exclusiva de administradores. Fila e interface pendentes.                                            |
| RF-033 | Exibir mural de propostas aprovadas        | Parcial. View `approved_proposals`. Mural, filtros e paginação pendentes.                                         |
| RF-034 | Manifestar interesse                       | Parcial. Inserção com RLS e unicidade. Interface e confirmação pendentes.                                         |
| RF-035 | Consultar próprios interesses              | Parcial. RLS para contas elegíveis. Tela pendente.                                                                |
| RF-036 | Administrar consulta de interesses         | Parcial. RLS de consulta administrativa. Tela e filtros pendentes.                                                |
| RF-037 | Selecionar proposta e associá-la a projeto | Parcial. RPC para responsável ou administrador. Fluxo visual e critérios de seleção pendentes.                    |
| RF-038 | Acompanhar situação pública da proposta    | Parcial. Etapas independentes da moderação, expostas na view aprovada. Interface pendente.                        |
| RF-039 | Concluir o desenvolvimento de proposta     | Parcial. Avanço ordenado em `advance_proposal`. Critérios institucionais, notificações e interface pendentes.     |

As decisões sobre vínculos, publicação, retenção, moderação, conclusão e dados acadêmicos estão em [DATABASE.md](./DATABASE.md). O plano de proteção dos formulários de visitantes está em [PERMISSIONS.md](./PERMISSIONS.md).
