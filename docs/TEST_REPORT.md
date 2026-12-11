# Relatório de testes da etapa 12

## Regressão do BUG-001

No Supabase remoto, o solicitante confirmou 17 falhas de GET de metadados com o papel e a identidade esperados. Em SQL remoto, a versão e o material estavam autorizados. Sob RLS, a simulação de download retornou o metadado e a de GET de metadados foi recusada pela política original. O Dashboard baixou e abriu o PNG. Os HTTP 400 reportados para as rotas de bytes ainda exigem correlação individual.

| Validação                                                    | Resultado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:sql`                                           | 14 migrations e 160 verificações passaram em PGlite. Download e consulta de metadados foram exercitados com estudante vinculado, professor responsável e administrador. A suíte verificou recusa a estudante sem vínculo e visitante de material pendente, preservação da publicação, liberação após aprovação, bloqueio de HEAD, listagem, assinatura e transformação. Uma política permissiva temporária verificou que os limites impostos pelas políticas restritivas continuam efetivos. O diagnóstico SQL somente leitura foi executado com um objeto sintético. |
| `node --test --test-concurrency=1 tests/*.test.mjs`          | 17 testes passaram e três suítes integradas permaneceram pendentes. Inclui handlers e Chromium com API simulada, com imagem e PDF, privacidade e preservação da publicação durante revisão.                                                                                                                                                                                                                                                                                                                                                                           |
| Sondagem HTTP                                                | Respostas simuladas verificaram as três rotas do Storage, Auth e PostgREST com o mesmo Bearer. A saída omite tokens, corpo de metadados, identificadores de usuário e dados de contato.                                                                                                                                                                                                                                                                                                                                                                               |
| `lint`, `typecheck`, `format:check`, `build`, `check:bundle` | Passaram. O build usou configuração pública sintética. O scanner não encontrou padrões de credenciais privilegiadas em 38 artefatos textuais.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Supabase local                                               | As três suítes integradas continuam pendentes, inclusive a de materiais ampliada com `.info()` e `.download()`. O daemon Docker estava indisponível.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Supabase remoto após a migration 14                          | Pendente. Os resultados remotos acima foram produzidos com as 13 migrations anteriores.                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

O teste SQL injeta `storage.operation` e simula os schemas de Auth e Storage. No navegador, as respostas simuladas vêm de um mapa local. Esses testes verificam a aplicação das políticas aos valores fornecidos e o comportamento da interface. O aceite exige os identificadores de operação, a RLS e os bytes da infraestrutura real. [Roteiro de diagnóstico](./MATERIALS.md#bug-001--diagnóstico-de-leitura-na-homologação-remota)

O teste SQL injeta `storage.operation` e simula os schemas de Auth e Storage. Os fixtures antigos do navegador aceitavam as duas variantes da URL e resolviam os bytes por um mapa local. Nenhum desses ambientes executava a autorização, o roteamento e a busca de bytes do Storage real. Os fixtures agora exigem a rota observada do SDK e reproduzem a resposta de recusa, mas a validação definitiva continua sendo HTTP com sessão e objeto reais. [Roteiro de diagnóstico](./MATERIALS.md#bug-001--diagnóstico-de-leitura-na-homologação-remota)

## Ambiente e comandos executados

Windows, Node.js 24.22.1, npm 11.19.1 e Chromium via Playwright. O servidor HTTP de teste opera em loopback. O PostgreSQL 17.5 embarcado via PGlite usa schemas simulados de Auth e Storage.

| Comando                                                                      | Resultado                                                                                                                                                                                                    |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `npm ci`                                                                     | Passou após atualizar o lockfile para incluir PGlite como dependência de desenvolvimento. O npm retornou zero vulnerabilidades conhecidas na consulta daquela execução.                                      |
| `npm run lint`                                                               | Passou.                                                                                                                                                                                                      |
| `npm run typecheck`                                                          | Passou.                                                                                                                                                                                                      |
| `npm run format:check`                                                       | Passou.                                                                                                                                                                                                      |
| `npm run build`, configuração local                                          | A nova validação interrompeu o build porque a URL informada tem caminho. O valor foi omitido e o arquivo de ambiente foi preservado.                                                                         |
| `npm run build`, com origem e chave sintéticas explícitas                    | Passou. Entrada de 395,80 kB minificados e 123,42 kB gzip.                                                                                                                                                   |
| `npm run check:bundle`                                                       | Passou no build sintético. 38 artefatos textuais verificados sem padrões de chave secreta, JWT `service_role`, chave privada ou URL com credencial.                                                          |
| `npm run test:sql`                                                           | Treze migrations e 141 verificações passaram. Validou atualização de publicação legada, seed simples reaplicável e fixture de homologação com um projeto publicado e as quatro situações de desenvolvimento. |
| `node --test --test-concurrency=1 tests/*.test.mjs` com revisão visual ativa | 16 passaram, 0 falharam e 3 ficaram pendentes.                                                                                                                                                               |
| `docker info` e consulta HTTP local de saúde                                 | Daemon Linux do Docker indisponível. A stack local não respondeu à checagem HTTP.                                                                                                                            |

A validação de bundle indica ausência dos padrões examinados no artefato desta rodada. Repita com a configuração aprovada de publicação. O arquivo de ambiente nunca foi exibido durante os testes.

## Suítes executadas e escopo

- **SQL.** PostgreSQL real embarcado, com Auth e Storage simulados. Asserções de grants, RLS, isolamento de perfis e projetos, snapshots, cotas, integridade, estado, permissões e versionamento. As fixtures da suíte usam rollback. A fixture de demonstração foi executada no banco efêmero depois dessa transação.
- **Handlers.** Doze testes de comentários, propostas e materiais. Cobertura de validação, CORS, cotas retornadas pelo backend simulado, corpo lento, formatos e limites de upload, autenticação, reserva, associação incompleta e respostas seguras.
- **Configuração pública.** Um teste de chaves publicáveis e origens seguras. A execução do build com a URL local também confirmou a falha controlada para valores rejeitados.
- **Chromium.** Três suítes de autenticação, catálogo e fluxos de projetos, comentários, materiais, propostas e interesse. APIs e contas sintéticas. A auditoria adicional executou o build em Vite Preview, usando os mesmos limites de rede local.

## Auditoria visual e foco

Foram examinadas 38 rotas em 39 cenários, a 375, 768, 1024 e 1440 px. Houve 156 medidas de largura nas páginas, mais quatro no diálogo, sem overflow horizontal de página e sem erros de console nos cenários registrados. O axe-core 4.14.1 não apontou violações nas 53 verificações automatizadas.

O item manual `aria-hidden-focus` do diálogo foi exercitado por teclado em Chromium. O foco iniciou em **Cancelar**, ficou entre os dois botões com Tab e Shift+Tab, permaneceu fora de regiões ocultas e retornou ao botão de origem ao pressionar Escape. Nenhuma RPC de salvamento foi enviada no cancelamento. O item continua sujeito à verificação com leitor de tela. As capturas e os relatórios ficam em `coverage/ui-review/`.

## Testes não executados

| Suíte                                     | Motivo                                                                                                                                               |
| ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `tests/auth-local.test.mjs`               | Ausência da stack completa e Mailpit. Confirmação, recuperação e expiração reais permanecem pendentes.                                               |
| `tests/materials-local.test.mjs`          | Ausência de Auth, PostgREST, Storage e Edge Runtime reais. Autorização, formatos, MIME, metadata e limite precisam ser conferidos na infraestrutura. |
| `tests/proposal-selection-local.test.mjs` | Ausência de duas sessões autenticadas na stack descartável. A disputa real permanece pendente.                                                       |

Recarga de rotas na Vercel, e-mail externo, concorrência e carga via HTTP e compatibilidade em outros navegadores não foram aferidos. Nenhuma operação remota foi executada. [Roteiro de homologação](./HOMOLOGATION.md)

## Reprodução

```powershell
npm ci
npm run lint
npm run typecheck
npm run format:check
npm run test:sql

# Para repetir o build de auditoria, use PowerShell em sessão isolada.
$env:VITE_SUPABASE_URL = 'https://supabase-fixture.example.invalid'
$env:VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_audit_fixture'
npm run build
npm run check:bundle

$env:UCE_TEST_CHROME_PATH = '<caminho do Chromium>'
$env:UCE_TEST_UI_REVIEW = '1'
node --test --test-concurrency=1 tests/*.test.mjs
```
