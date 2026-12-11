# Progresso do Portal UCE

| Etapa | Cronograma oficial                | Situação                                                                                                                                    |
| ----- | --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| 01    | Inicialização do projeto          | Concluída. Scaffold, ferramentas e página inicial.                                                                                          |
| 02    | Banco de dados e migrations       | Infraestrutura entregue com correções da auditoria 02.1. Seis migrations aplicadas no Supabase remoto, conforme informado pelo solicitante. |
| 03    | Identidade visual e layout        | Entregue. Sistema visual provisório, componentes, layouts e navegação com conteúdo demonstrativo.                                           |
| 04    | Autenticação e usuários           | Implementada. Homologação na stack completa e automação de convites privilegiados pendentes.                                                |
| 05    | Catálogo público                  | Implementado. Aplicação da migration 07 e homologação HTTP na stack completa pendentes.                                                     |
| 06    | Cadastro e publicação de projetos | Implementada. Migration 08 e homologação Supabase completa pendentes.                                                                       |
| 07    | Comentários                       | Implementada. Migration 09, publicação da Edge Function e homologação na stack completa pendentes.                                          |
| 08    | Mural de propostas                | Implementada. Migration 10, publicação da função e homologação na stack completa pendentes.                                                 |
| 09    | Interesse e seleção               | Implementada. Migration 11 e homologação na stack completa pendentes.                                                                       |
| 10    | Imagens e documentos              | Implementada. Migration 12, publicação da função e homologação na stack completa pendentes.                                                 |
| 11    | Refinamento visual                | Entregue. A busca de equipes requer a migration 13. Homologação integrada e revisão assistiva manual pendentes.                             |
| 12    | Testes e auditoria                | Auditoria local entregue. Homologação de infraestrutura, confirmação do ART_01 integral e ajustes de configuração pendentes.                |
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

## Validação da etapa 04

- A suíte Chromium isolada exercitou a interface e o SDK com um servidor HTTP simulado, incluindo cadastro, confirmação, aprovação, desativação, recuperação e expiração de sessão.
- As seis migrations e as 59 verificações SQL foram executadas novamente em PostgreSQL 17.5 embarcado, incluindo a negação de autoatribuição de privilégios. Auth e Storage foram simulados nessa execução.
- A suíte de Auth, RLS e Mailpit na stack real continua pendente. O daemon Docker estava indisponível e a CLI local recebeu conexão recusada. O roteiro de homologação e a configuração de e-mails estão em [AUTHENTICATION.md](./AUTHENTICATION.md).

## Validação da etapa 05

- As sete migrations e 61 verificações SQL passaram em PostgreSQL embarcado. A suíte Chromium com API simulada passou por busca, filtros combinados, paginação, detalhes, download e nova tentativa após erro.
- A migration 07 e os testes HTTP com PostgREST e Storage na stack completa ficam pendentes de homologação. [Catálogo público](./CATALOG.md)

Na etapa 06, o solicitante adiou o SMTP personalizado para a etapa 13. A homologação inicial usará contas de teste confirmadas manualmente. Consulte [PROJECT_WORKFLOW.md](./PROJECT_WORKFLOW.md).

## Validação da etapa 06

- As oito migrations e 73 verificações SQL passaram em PostgreSQL embarcado. A cobertura inclui autorização, parecer, reenvio, preservação da publicação, rollback do envio inválido, rejeição de gravação desatualizada e gestão de períodos.
- As três suítes Chromium passaram com APIs simuladas em loopback. Elas cobrem autenticação, catálogo e fluxo completo de projetos. A homologação com Auth, PostgREST e Storage reais continua pendente.

## Validação da etapa 07

- As nove migrations e 85 verificações SQL passaram em PostgreSQL 17.5 embarcado via PGlite, com Auth e Storage simulados. A suíte verificou ingresso restrito, estado pendente, aprovação, rejeição, cotas persistentes e recusa das três RPCs diretas de projetos.
- Passaram três testes do handler com requisições HTTP simuladas e três suítes em Chromium com API simulada em loopback. O navegador exercitou envio público, falha e nova tentativa, aprovação pelo responsável, rejeição administrativa e renderização de marcação como texto, junto das regressões de autenticação, catálogo e publicação.
- A publicação da função, a homologação HTTP da stack Supabase e os testes reais de concorrência e carga continuam pendentes. [Comentários e moderação](./COMMENTS.md)

## Validação da etapa 08

- As dez migrations e 97 verificações SQL passaram em PostgreSQL 17.5 via PGlite, com Auth e Storage simulados. A cobertura inclui ingresso, privacidade de contatos, cotas, moderação e regressões de projetos e comentários.
- Os testes de handlers e as suítes Chromium em loopback executaram o ingresso dos dois tipos, Unicode literal e escapado, falha e nova tentativa, moderação, filtros e paginação. O teste que requer a stack Supabase local permanece pendente.
- A publicação da Edge Function, a homologação com o Supabase completo e os testes de carga e concorrência real estão pendentes. [Mural de propostas](./PROPOSALS.md)

## Validação da etapa 09

- As onze migrations e 114 verificações SQL passaram em PostgreSQL 17.5 via PGlite, com Auth e Storage simulados. A suíte cobre autoria e data do interesse, isolamento, seleção, transições e visibilidade do vínculo.
- Passaram seis testes de handlers e três suítes em Chromium com API simulada. O navegador exercitou registro e recuperação após falha, duplicata, consulta própria e administrativa, seleção, avanço, atualização do mural e link público, além das regressões dos módulos anteriores.
- Os dois testes que exigem a stack Supabase local ficaram pendentes. Isso inclui o teste de seleções concorrentes via PostgREST com professor e administrador. O Docker local estava indisponível. [Interesse, seleção e desenvolvimento](./INTERESTS_AND_SELECTION.md)

## Validação da etapa 10

- As doze migrations e 135 verificações SQL passaram em PostgreSQL 17.5 via PGlite, com Auth e Storage simulados. A suíte verificou mediação, permissões no início e na conclusão, cota, substituição e isolamento da publicação.
- Os handlers e as suítes Chromium passaram com APIs simuladas. A cobertura inclui arquivos abaixo, exatamente no limite e acima de 5.242.880 bytes, validação estrutural, visualização pelo professor, download, perda de confirmação e preservação dos materiais publicados durante a revisão.
- O Docker local estava indisponível. A homologação HTTP integrada de Auth, PostgREST, Storage e Edge Functions permanece pendente. [Materiais](./MATERIALS.md)

## Validação da etapa 11

- As treze migrations e 141 verificações SQL passaram em PostgreSQL 17.5 via PGlite, com Auth e Storage simulados. A fixture de homologação criou o projeto publicado e as quatro situações de desenvolvimento no banco isolado.
- Passaram 14 testes de handlers e suítes Chromium, com três testes de infraestrutura real pendentes. Foram revisadas 38 rotas em 39 cenários, em 375, 768, 1024 e 1440 px. O axe-core não apontou violações nas 53 verificações executadas, incluindo o diálogo de submissão.
- A entrada do JavaScript passou de 883,17 kB para 395,48 kB. A soma inicial com preloads passou para 659,56 kB. O build concluiu sem aviso de chunk acima de 500 kB. [Revisão visual e acessibilidade](./UI_UX_REVIEW.md)

## Validação da etapa 12

- `npm ci`, lint, verificação de tipos e de formatação passaram. O build passou com configuração sintética. A configuração local contém um caminho adicional na URL do Supabase e foi preservada para conferência com o responsável.
- Passaram 141 verificações SQL em PostgreSQL embarcado e 16 testes de handlers, configuração e Chromium. As 53 verificações axe-core não indicaram violações. O teste de teclado percorreu o diálogo, retornou ao acionador com Escape e confirmou ausência de salvamento ao cancelar.
- Três testes que exigem a stack Supabase real ficaram pendentes. As treze migrations originais foram preservadas. Não houve alteração remota. [Auditoria](./FINAL_AUDIT.md) · [Testes](./TEST_REPORT.md) · [Homologação](./HOMOLOGATION.md)

## Homologação real e BUG-001

- O solicitante confirmou as 13 migrations, as três Edge Functions, o bucket privado com limite de 5.242.880 bytes, o login dos três perfis e o envio de uma imagem com associação e metadado presentes no Supabase remoto.
- Os logs e as consultas do solicitante confirmaram a recusa de `object.get_authenticated_info` no Storage remoto. O Dashboard baixou e abriu o PNG. A migration 14 foi preparada para admitir metadados e bytes com a mesma autorização. A aplicação e o aceite HTTP remoto, inclusive a correlação dos erros nas rotas de bytes, permanecem pendentes. [Diagnóstico](./MATERIALS.md#bug-001--diagnóstico-de-leitura-na-homologação-remota)
