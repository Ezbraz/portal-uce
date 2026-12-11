# Cadastro, avaliação e publicação

Os painéis usam o cliente Supabase autenticado e as regras RLS existentes. A leitura pública continua nas views do catálogo. A migration `20261211000800_project_workspace.sql` deve ser revisada e aplicada em homologação junto às sete anteriores.

## Rotas e ações

| Papel                  | Rotas                                                                                                          | Ações                                                                                                            |
| ---------------------- | -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| Estudante aprovado     | `/estudante/projetos`, `/estudante/projetos/novo`, `/estudante/projetos/:id`, `/estudante/projetos/:id/editar` | Criar rascunho, consultar projetos vinculados, editar com permissão, ler parecer, reenviar e abrir nova revisão. |
| Professor aprovado     | `/professor/projetos`, `/professor/avaliacoes`, `/professor/projetos/:id`                                      | Consultar projetos sob responsabilidade, filtrar situações, gerenciar equipe e avaliar a versão submetida.       |
| Administrador aprovado | `/admin/projetos`, `/admin/projetos/:id`, `/admin/periodos`                                                    | Consultar todos os projetos, avaliar, gerir equipe, reatribuir orientador e cadastrar ou corrigir períodos.      |

## Ciclo da versão

1. O estudante seleciona disciplina, período e orientador aprovado. `create_project` registra o criador na equipe e abre o primeiro rascunho. Disciplina e período ficam fixos no projeto, e a administração pode reatribuir o orientador.
2. O formulário aceita rascunhos incompletos. O envio exige título, descrição, objetivos, vínculos acadêmicos, orientador aprovado e pelo menos um estudante aprovado. O formulário antecipa as verificações, e o banco decide a operação.
3. `save_project_work` bloqueia a versão em trabalho, compara `updated_at` e executa `save_project_version` e `save_project_details` na mesma transação. Ao enviar, chama `submit_project_version` na mesma transação. Se alguma etapa falhar, o estado anterior é preservado. Quando o retorno de uma operação é incerto, consulte o projeto atualizado antes de repetir.

A migration 09 reserva as três funções legadas para uso interno. Os clientes da API salvam e submetem por `save_project_work`. 4. O professor responsável ou a administração pode solicitar ajustes com justificativa ou aprovar. A interface pede confirmação, e `review_project_version` verifica o `review_token` da submissão atual. Um reenvio tem token novo. 5. A aprovação troca o ponteiro público e captura os nomes da equipe. `open_project_revision` abre uma cópia editável do conteúdo e dos materiais da publicação. A versão pública permanece disponível até a aprovação da atualização.

## Equipe, materiais e períodos

A busca de estudantes usa a RPC `search_project_students` da migration 13. Ela exige um projeto autorizado, limita a busca ao prefixo do nome e retorna estudantes aprovados ainda fora da equipe. A inclusão usa `set_project_member`. Durante a avaliação, a busca e a alteração da equipe ficam bloqueadas.

- `read_project_team` devolve nomes, papel, situação de aprovação e indicação de edição somente para a equipe do projeto autorizado. A interface do estudante consulta a equipe. Para incluir um participante, o responsável ou administrador usa o UUID de um estudante aprovado. A administração pode conferir esse identificador em **Usuários**. `set_project_member` protege o criador e bloqueia alterações na equipe durante a avaliação.
- `add_project_asset` inclui links HTTPS e `remove_project_asset` remove associações da versão editável. Arquivos são enviados ou substituídos pelo fluxo mediado e os herdados permanecem na lista. A integração completa do RF-016 com a stack Supabase continua pendente de homologação. [Materiais](./MATERIALS.md)
- `save_academic_term` permite criar e corrigir código e datas de períodos a administradores aprovados. A coordenação fornece os dados. A correção de um período já vinculado atualiza essa referência para os projetos correspondentes.

## Homologação

Use uma stack Supabase local descartável. Aplique as oito migrations, configure a URL e a chave publicável e prepare contas de teste confirmadas manualmente para estudante, professor responsável, outro professor e administrador. O solicitante adiou o **SMTP personalizado para a etapa 13**.

1. Cadastre um período fictício. Entre como estudante, crie um projeto e salve um rascunho incompleto. Confira a validação do envio e a ausência no catálogo.
2. Complete o conteúdo e envie. Como orientador, solicite ajustes com justificativa. Como estudante, confira o parecer, ajuste e reenvie.
3. Aprove como orientador e confira a publicação como visitante. Abra uma revisão, altere o texto e confira que o visitante ainda vê a versão anterior. Aprove a revisão e confira o catálogo novamente.
4. Teste outro professor tentando ler ou avaliar o projeto, estudante sem edição, inclusão e remoção de membro, gravação desatualizada, queda de conexão e tentativa de editar uma versão em avaliação.

Rode `supabase/tests/portal_uce.sql` conforme [DATABASE.md](./DATABASE.md). Para a suíte de interface simulada, defina `UCE_TEST_CHROME_PATH` e rode `node --test tests/project-workflow-browser.test.mjs`. O teste usa somente loopback. Na stack completa, confirme as relações do PostgREST e repita o fluxo com Auth e RLS reais.
