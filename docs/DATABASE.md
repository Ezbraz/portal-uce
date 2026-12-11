# Banco de dados

O Portal UCE usa PostgreSQL no Supabase. A identidade vive em `auth.users`. O perfil, as permissões e os dados acadêmicos vivem no banco do portal. As relações de acesso estão detalhadas em [PERMISSIONS.md](./PERMISSIONS.md).

## Modelo relacional

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : origina
    PROFILES ||--o| PROFILE_ACADEMIC_DATA : possui
    DISCIPLINES ||--o{ PROJECTS : classifica
    ACADEMIC_TERMS ||--o{ PROJECTS : situa
    PROFILES ||--o{ PROJECTS : cria
    PROFILES ||--o{ PROJECTS : orienta
    PROJECTS ||--o{ PROJECT_MEMBERS : autoriza
    PROFILES ||--o{ PROJECT_MEMBERS : participa
    PROJECTS ||--|{ PROJECT_VERSIONS : contém
    PROJECTS o|--o| PROJECT_VERSIONS : aponta_para_versão_em_trabalho
    PROJECTS o|--o| PROJECT_VERSIONS : aponta_para_versão_publicada
    PROJECT_VERSIONS ||--o{ PROJECT_ASSETS : contém
    PROJECT_VERSIONS ||--o| PROJECT_TEAM_SNAPSHOTS : congela
    STORAGE_OBJECTS o|--o{ PROJECT_ASSETS : armazena
    PROJECTS ||--o{ COMMENTS : recebe
    PROFILES o|--o{ COMMENTS : modera
    PROFILES o|--o{ PROJECT_VERSIONS : avalia
    PROFILES o|--o{ PROPOSALS : modera
    PROPOSALS ||--o| PROPOSAL_CONTACTS : guarda
    PROPOSALS ||--o{ INTERESTS : recebe
    PROFILES ||--o{ INTERESTS : manifesta
    PROPOSALS ||--o| PROPOSAL_PROJECTS : seleciona
    PROJECTS ||--o{ PROPOSAL_PROJECTS : atende
    PROFILES ||--o{ PROPOSAL_PROJECTS : vincula
```

## Entidades e campos

Chaves de entidade e referências usam UUID. `project_members` tem chave composta. `profile_academic_data`, `proposal_contacts` e `proposal_projects` usam a própria referência como chave. Datas de operação usam `timestamptz`. Os limites de texto, as unicidades, os tipos enumerados, as FKs e os índices estão nas migrations.

| Entidade                             | Campos e integridade                                                                                                                                                                                      |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`                           | ID de Auth, identificador opaco de catálogo, nome de exibição, papel, situação da conta, criação e atualização. Professor e administrador só podem ter situação aprovada ou desativada.                   |
| `profile_academic_data`              | Perfil, matrícula declarada, curso e timestamps. Visível ao próprio usuário habilitado e a administradores. A matrícula permanece autodeclarada até a definição do processo institucional de verificação. |
| `disciplines`                        | Código único, nome e criação. A migration de referência inclui UCE I, UCE II e UCE III.                                                                                                                   |
| `academic_terms`                     | Código único, início, fim e criação. O fim deve ser igual ou posterior ao início.                                                                                                                         |
| `projects`                           | Disciplina, período, criador, professor responsável, versão em trabalho, versão publicada e timestamps. A situação deriva desses ponteiros e do estado da versão em trabalho.                             |
| `project_members`                    | Projeto, estudante, permissão de edição e criação. O criador entra com permissão de edição.                                                                                                               |
| `project_versions`                   | Projeto, número sequencial, estado, título, descrição, objetivos, metodologia e resultados. Guarda envio, token da rodada, avaliação, responsável, parecer e timestamps.                                  |
| `project_assets`                     | Versão, tipo, rótulo, URL externa HTTPS ou caminho de objeto privado, versão de origem do arquivo herdado e criação. Cada revisão mantém sua associação ao arquivo.                                       |
| `uce_private.project_team_snapshots` | Versão aprovada, identificador de catálogo e nome do professor, nomes dos estudantes participantes. O catálogo consulta a captura da versão publicada.                                                    |
| `comments`                           | Projeto, nome informado, texto, situação e dados de moderação, criação.                                                                                                                                   |
| `proposals`                          | Tipo, título, descrição, situação de moderação, etapa de desenvolvimento, moderador e timestamps.                                                                                                         |
| `proposal_contacts`                  | Proposta, nome e e-mail opcionais e criação. Pelo menos um dado de contato quando a linha existe.                                                                                                         |
| `interests`                          | Proposta, perfil e criação. A restrição única por proposta e perfil impede duplicidade, inclusive em envios concorrentes.                                                                                 |
| `proposal_projects`                  | Proposta selecionada, projeto, responsável pela seleção e criação. Cada proposta tem no máximo um projeto selecionado nesta etapa.                                                                        |

As views `published_projects`, `published_project_assets`, `published_project_comments` e `approved_proposals` são a superfície pública. O catálogo exibe o professor responsável e os estudantes participantes da versão publicada. Para filtrar por professor, use igualdade em `professor_catalog_id`, um UUID estável separado do ID de Auth. IDs de contas, matrículas, e-mails, contatos, permissões de membros, pareceres e ponteiros de trabalho ficam fora dessas projeções. O nome informado no comentário faz parte do conteúdo que pode ser publicado após moderação.

`published_proposal_projects` acrescenta somente os UUIDs dos vínculos entre as duas projeções públicas. As views privadas `proposal_interest_details` e `project_proposal_details` mantêm a RLS das tabelas de origem. [Interesse, seleção e desenvolvimento](./INTERESTS_AND_SELECTION.md)

## Estados e decisões provisórias

- Disciplina e período são definidos na criação do projeto e permanecem fixos. A criação exige um professor aprovado e inclui o estudante criador. Um administrador pode reatribuir o professor. A primeira aprovação disponibiliza o projeto no catálogo e futuras revisões preservam a divulgação existente.
- O rascunho começa em `draft`. O envio muda para `in_review` e gera um token para a rodada. Uma solicitação de ajustes exige parecer e muda para `changes_requested`. Um novo envio gera outro token. A aprovação muda a versão para `approved` e troca os ponteiros em uma transação. FKs compostas impedem vincular a versão de outro projeto.
- `save_project_details` grava o conjunto de campos adicionais: público-alvo, atividades, parceiros, situação do projeto e datas de início e conclusão. `save_project_version` continua gravando `results`, que reúne resultados e impactos. A situação do projeto é texto opcional independente do estado editorial. Quando ambas as datas são informadas, a conclusão deve ser igual ou posterior ao início.
- A abertura de revisão copia os campos publicados e as associações de materiais. Alterações e remoções operam sobre a cópia da versão em trabalho. Publicações anteriores permanecem como histórico interno. A versão em trabalho mantém o parecer atual até o reenvio. Um histórico separado de eventos de revisão e moderação depende de validação.
- Professor responsável e administrador gerenciam o vínculo de estudantes aprovados. O criador mantém sua permissão e a lista fica bloqueada durante a avaliação. A aprovação registra os nomes dos participantes vinculados e do professor então responsável enquanto o projeto está bloqueado. Edições de nome, vínculos e reatribuições aparecem no catálogo quando uma nova versão é aprovada. Para publicações anteriores, a migration usa os vínculos e nomes disponíveis no momento da aplicação, pois o schema anterior não guardava esse histórico.
- A moderação da proposta segue `pending → approved | rejected`. O desenvolvimento segue `available → under_evaluation → in_development → completed`. A seleção usa um projeto já existente, vincula a proposta e avança a etapa na mesma transação. Múltiplos projetos por proposta, reabertura, desistência, seleção de interessados e critérios para concluir dependem de validação.
- O perfil aprovado habilita operações autenticadas. As FKs preservam vínculos acadêmicos e registros de moderação. Para suspender acesso, use a desativação da conta. A política de retenção e eliminação de dados pessoais ainda precisa de definição institucional.
- Os períodos letivos reais, os campos acadêmicos exigidos e a validação de matrícula precisam ser confirmados com a coordenação. A etapa 06 oferece cadastro e edição por administradores aprovados via RPC. Consulte [PROJECT_WORKFLOW.md](./PROJECT_WORKFLOW.md).

## Storage

O bucket `uce-project-materials` é privado e aceita JPEG, PNG, WebP e PDF de até 10 MiB. Objetos usam `<id-da-versão-de-origem>/<uuid-do-objeto>`. Ao iniciar uma revisão, cada link ou arquivo ganha uma nova associação. O arquivo continua no mesmo caminho e é tratado como imutável. A RPC de registro de um novo arquivo exige um caminho da versão em trabalho e valida o objeto e o MIME.

O gateway futuro deve verificar identidade e permissão de edição, validar conteúdo, MIME e tamanho, oferecer varredura e usar um UUID novo em uploads sem sobrescrita. Antes de remover um objeto órfão pela API, verifique referências ao caminho em todas as versões e respeite a janela de reenvio. A confidencialidade dos links externos também depende do serviço que hospeda o conteúdo.

As políticas permitem download comum, com uma sessão autorizada ou com a credencial publicável quando o objeto pertence à publicação atual. Geração de URLs assinadas pelo navegador, listagem, uploads, substituições e deleções diretas ficam bloqueados para o bucket. A política requer uma versão do Supabase Storage que ofereça `storage.allow_only_operation(text)`. Verifique esse pré-requisito no ambiente de destino. [Controle de acesso no Supabase Storage](https://supabase.com/docs/guides/storage/security/access-control)

## Aplicação local e validação

Com Docker em execução, use a Supabase CLI **3.6.0** a partir da raiz do projeto:

```sh
npx --yes supabase@3.6.0 start
npx --yes supabase@3.6.0 db reset
```

`db reset` sem destino remoto recria a base local. Execute-o em uma base local descartável. As migrations são aplicadas em ordem e incluem as disciplinas. Os exemplos fictícios são opcionais e ficam em `supabase/seeds/demo.sql`, fora do fluxo automático.

Use o PostgreSQL local indicado por `npx --yes supabase@3.6.0 status`. Os exemplos abaixo usam o host e a porta locais padrão. Forneça a credencial de desenvolvimento pelo prompt do `psql`.

```sh
psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 54322 -U postgres -d postgres -f supabase/tests/portal_uce.sql
psql -X -v ON_ERROR_STOP=1 -h 127.0.0.1 -p 54322 -U postgres -d postgres -f supabase/seeds/demo.sql
```

O teste cria fixtures por transação e faz rollback. Ele alterna papéis do banco e simula os contextos JWT e Storage. A execução em PostgreSQL embarcado com schemas gerenciados simulados é registrada em [PROGRESS.md](./PROGRESS.md). Na stack completa, repita o teste SQL e faça os testes de integração de Auth e PostgREST e de download e assinatura no Storage via HTTP.

No PowerShell, gere os tipos após cada mudança no schema e formate o arquivo:

```powershell
npx --yes supabase@3.6.0 gen types --lang typescript --schema public | Set-Content -Encoding UTF8 src/types/database.types.ts
npx prettier --write src/types/database.types.ts
```

## Aplicação em um projeto Supabase

Após validar em ambiente local e receber autorização para o destino escolhido, revise o histórico de migrations, confirme o projeto de homologação e a disponibilidade de backup. No SQL Editor desse projeto, verifique a função exigida pelas políticas de Storage:

```sql
select to_regprocedure('storage.allow_only_operation(text)') as storage_operation_helper;
```

O resultado esperado é `storage.allow_only_operation(text)`. Se retornar `NULL`, confirme a versão do Storage com o suporte ou com o operador do ambiente antes de aplicar as migrations. Complemente a consulta com testes HTTP de download autorizado e de recusa de assinatura e acesso a material pendente.

Os argumentos abaixo foram conferidos na Supabase CLI **3.6.0**. Autentique a CLI, substitua `PROJECT_REF` pela referência de homologação, confira o destino na prévia e revise a operação antes de confirmar. [Referência da CLI](https://supabase.com/docs/reference/cli/supabase-db-push)

```sh
npx --yes supabase@3.6.0 db push --dry-run --remote=PROJECT_REF --skip-vault
npx --yes supabase@3.6.0 db push --remote=PROJECT_REF --skip-vault
```

O seed de referência segue com as migrations. O arquivo demonstrativo é exclusivo do desenvolvimento local. Revise no Dashboard a confirmação de e-mail, as URLs de redirecionamento para o ambiente e a desativação de sessões Auth anônimas. O `config.toml` deste repositório define o ambiente local.

## Primeiro administrador

1. Um operador autorizado convida a pessoa pelo Supabase Auth. Confirme a identidade e peça que conclua a verificação do e-mail. Use uma conta institucional separada para administração e habilite MFA antes do uso administrativo.
2. No SQL Editor do projeto verificado, confirme o UUID em **Authentication → Users**. Substitua o marcador na instrução abaixo pelo UUID verificado. Execute como operador do banco para promover o primeiro administrador.

```sql
begin;
lock table public.profiles in share row exclusive mode;

update public.profiles p
set role = 'admin', status = 'approved'
from auth.users u
where p.id = u.id
  and p.id = '<UUID_VERIFICADO>'::uuid
  and u.email_confirmed_at is not null
  and not coalesce(u.is_anonymous, false)
  and p.role = 'student'
  and p.status = 'pending'
  and not exists (select 1 from public.profiles where role = 'admin' and status = 'approved')
  and not exists (select 1 from public.projects where created_by = p.id or responsible_professor_id = p.id)
  and not exists (select 1 from public.project_members where profile_id = p.id)
returning p.id, p.role, p.status;

commit;
```

O resultado esperado é uma linha com o UUID conferido e situação `approved`. Se o resultado estiver vazio, investigue a identidade, a confirmação de e-mail e a existência de outro administrador. Professores e administradores seguintes passam pelo convite e pela RPC `set_account_access`, executada por um administrador aprovado após verificar a identidade. MFA é uma orientação operacional. A confirmação de AAL2 para RPCs depende da política institucional.
