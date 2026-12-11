# Relatório de testes da etapa 12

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
