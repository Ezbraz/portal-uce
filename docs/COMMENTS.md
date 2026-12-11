# Comentários e moderação

Na página pública de um projeto, a lista consulta `published_project_comments` com paginação de dez itens, ordenados por data de envio decrescente e ID. A data exibida é a de envio, pois a projeção não fornece a data da decisão. O formulário usa React Hook Form e Zod. Após a confirmação do servidor, ele é limpo e informa que o comentário será analisado. A lista pública segue a projeção do banco.

O professor responsável e o administrador consultam `comments` com as políticas RLS existentes em `/professor/comentarios` e `/admin/comentarios`. O painel mostra pendentes por padrão e permite filtrar por projeto e situação. A decisão confirmada usa `moderate_comment`, que verifica o papel, a responsabilidade pelo projeto e a situação atual. Nomes e textos são renderizados como texto pelo React. A moderação deve rejeitar comentários com dados pessoais inadequados para publicação.

## Ingresso público

A leitura do corpo dos formulários públicos tem prazo de dez segundos. O timeout cancela a leitura antes da RPC e retorna HTTP 408.

O navegador chama a Edge Function `receive-comment`. O endpoint aceita POST com JSON e OPTIONS para preflight. Valida UUID, estrutura exata do objeto, nome de até 120 caracteres, texto de até 4.000 caracteres e campo-armadilha vazio. Limita o corpo a 20 KiB durante a leitura. Um timeout limita a chamada ao banco e as respostas não incluem detalhes internos. A função não registra o nome, texto, conteúdo da requisição nem credenciais.

A migration 09 cria `ingest_public_comment`, executável por `service_role`. A RPC usa operações atômicas de PostgreSQL em janelas fixas de um minuto. Consome até 60 tentativas válidas por minuto em todo o ingresso, confirma que o projeto está publicado e permite até cinco tentativas por minuto por projeto. Os contadores persistem no schema privado entre instâncias da função. Quando aceita o envio, a RPC chama `receive_comment` na mesma transação e registra o comentário como pendente. A resposta de limite é HTTP 429.

A proteção inicial usa limites por destino, um limite global e um campo-armadilha, sem depender de serviço externo. CORS restringe os navegadores às origens configuradas. Clientes fora do navegador podem forjar o cabeçalho Origin, que não é usado como identidade para a limitação de frequência. Um cliente pode consumir a cota compartilhada e bloquear temporariamente outros visitantes. Janelas fixas também permitem picos na virada de minuto. Antes da abertura pública, valide a capacidade sob carga e acrescente CAPTCHA com verificação no servidor ou controle de tráfego equivalente no gateway, conforme decisão institucional. Os utilitários de validação HTTP, CORS e chamada privilegiada em `supabase/functions/_shared/public-ingress.mjs` também atendem ao mural. [Mural de propostas](./PROPOSALS.md)

## Configuração

| Variável                     | Uso                                                                                                                                               |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `SUPABASE_URL`               | URL da API fornecida pelo runtime da Edge Function.                                                                                               |
| `SUPABASE_SECRET_KEYS`       | A função usa a chave secreta `default` fornecida pelo runtime quando disponível.                                                                  |
| `SUPABASE_SERVICE_ROLE_KEY`  | Credencial legada do runtime para ambientes que ainda a utilizam.                                                                                 |
| `UCE_PUBLIC_INGRESS_ORIGINS` | Lista separada por vírgulas de origens exatas do frontend, com protocolo e porta quando aplicável. Ausência de uma lista válida fecha o ingresso. |

Configure a lista local em um arquivo privado de ambiente do servidor, por exemplo com `UCE_PUBLIC_INGRESS_ORIGINS=http://localhost:5173,http://127.0.0.1:5173`. O Vite continua usando apenas a URL e a chave publicável. A função usa `verify_jwt = false` em `supabase/config.toml` para receber visitantes sem sessão. A autenticação privilegiada acontece entre a função e o banco.

Na stack local descartável, inicie o Supabase e confirme que as nove migrations foram aplicadas antes de servir a função. Configure a aplicação para usar as credenciais publicáveis locais.

```sh
npx --yes supabase@3.6.0 start
npx --yes supabase@3.6.0 functions serve receive-comment --env-file <arquivo-local-privado>
```

Para futura publicação autorizada, aplique primeiro as migrations pendentes ao destino auditado, configure a lista de origens no ambiente da função e publique com o comando abaixo. Execute também a homologação nesse ambiente antes de divulgar o formulário.

```sh
npx --yes supabase@3.6.0 functions deploy receive-comment --remote=PROJECT_REF --no-verify-jwt
```

## Homologação

1. Em ambiente isolado, publique um projeto de teste e mantenha outro em avaliação. Envie um comentário como visitante no projeto publicado e confirme que aparece somente no painel de moderação. A requisição para o projeto em avaliação deve receber 404.
2. Teste nome e texto vazios, requisição acima de 20 KiB, origem não autorizada e tentativas de enviar campos de aprovação. Confirme que os envios inválidos não criam comentários.
3. Como professor responsável, aprove um comentário e rejeite outro. Confira na página pública que só o aprovado aparece e que marcação HTML é apresentada literalmente. Como outro professor, confirme a ausência do comentário e a recusa da RPC. Repita as decisões com o administrador.
4. Na mesma janela UTC, faça cinco envios válidos em um projeto e confirme o 429 no próximo. Teste requisições concorrentes, a cota global com múltiplos projetos, o reinício da função e o retorno ao ingressar em nova janela. Use dados sintéticos e um ambiente descartável.
5. Simule indisponibilidade da função e do PostgREST. Confirme o feedback, a retenção do texto em caso de falha de envio e a nova tentativa da listagem. Um timeout pode ocorrer depois de o banco aceitar um comentário, então uma repetição pode gerar duplicata pendente.
6. Valide rascunho, envio e reenvio por `save_project_work`. Com credencial de um estudante autorizado, confirme a recusa das três RPCs legadas de escrita direta.
