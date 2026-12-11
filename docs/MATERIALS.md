# Imagens, documentos e links

O bucket privado `uce-project-materials` aceita JPEG (`.jpg`, `.jpeg`), PNG, WebP e PDF de **até 5 MB (5.242.880 bytes) por arquivo**. A migration 12 reduz o limite do bucket para novas gravações. Os objetos legados continuam disponíveis conforme as regras da versão. Cada versão em trabalho pode receber até **12 arquivos**, além de links HTTPS. Substituir um arquivo mantém a contagem. Cada editor pode reservar até seis envios por minuto e 20 a cada 24 horas, com um teto global de 60 por minuto. Reservas feitas antes de um envio incompleto também entram no limite. Os limiares de quantidade e frequência são provisórios para homologação.

Estudantes aprovados com permissão de edição gerenciam materiais da versão em trabalho enquanto ela está em rascunho ou com ajustes solicitados. O editor oferece seleção por teclado, arraste, prévia de imagens, legenda e operações de inclusão, substituição e remoção. Somente as associações da versão em trabalho são alteradas. A legenda é usada também como texto alternativo da imagem.

## Autorização e fluxo

1. O navegador envia um arquivo em POST à Edge Function `upload-project-material`, com o JWT da sessão. São enviados também os IDs do projeto e versão, MIME, extensão, tamanho e legenda. Uma substituição inclui o ID da associação a substituir.
2. A função exige autenticação no gateway e consulta o usuário no Supabase Auth antes de reservar o upload. `prepare_material_upload` confere conta aprovada, vínculo editável e versão em trabalho. A reserva gera um UUID, vincula autor, projeto, versão, tamanho, MIME, legenda e eventual substituição, e expira em dez minutos.
3. A função limita a leitura a 5.242.880 bytes, confere o tamanho recebido e a estrutura do conteúdo. Grava em `<id-da-versão>/<uuid-da-operação>` com sobrescrita desativada. O nome original não é persistido nem usado no caminho.
4. `complete_material_upload` revalida autor, conta, vínculo e a versão em trabalho. O banco verifica a reserva, o caminho gerado e o tamanho e MIME registrados pelo Storage. Inserir a nova associação, remover a associação substituída e encerrar a reserva ocorrem na mesma transação. O bloqueio do projeto serializa a operação com a submissão e com mudanças na equipe.

As RPCs de upload só são executáveis por `service_role`. A RPC `add_project_asset` existe para links HTTPS e recusa caminhos de Storage. O editor usa `remove_project_asset` para remover uma associação, sem excluir o objeto físico. A abertura de uma revisão copia as associações existentes e mantém o caminho e a versão de origem. [Autenticação das Edge Functions](https://supabase.com/docs/guides/functions/auth-headers) · [Uploads no Supabase Storage](https://supabase.com/docs/guides/storage/uploads/standard-uploads)

As páginas autorizadas de estudante, professor e administrador usam downloads com a sessão do usuário. O professor responsável pode consultar imagens e baixar PDFs da versão submetida antes da decisão. A página pública usa `published_project_assets` e os downloads permitidos pelas políticas do Storage para a publicação atual. As imagens abrem em um diálogo com saída por Escape e as URLs temporárias de navegador são liberadas. PDFs são baixados como arquivos. A aplicação não usa URLs assinadas nem permanentes para esses materiais.

## Validação e limites

A extensão declarada deve corresponder ao MIME e o conteúdo passa por validação independente. O servidor verifica marcadores e segmentos do JPEG, chunks e CRC do PNG, decodificação limitada de seus dados comprimidos, contêiner e cabeçalhos de imagem do WebP e estrutura de referência e encerramento do PDF. Para evitar imagens desproporcionais, a validação limita largura e altura declaradas a 8.192 pixels e área a 20 milhões de pixels. A descompressão de PNG aceita até 48 MiB de dados de pixels e filtros.

As verificações são estruturais. Elas não fazem decodificação integral de JPEG ou WebP, interpretação de todos os objetos de PDF, varredura antimalware nem remoção de metadados como EXIF. PDFs podem conter conteúdo ativo para leitores externos. Antes de publicar, a equipe deve verificar se o material contém dados pessoais ou imagens de terceiros sem autorização adequada. [Limites do Supabase Storage](https://supabase.com/docs/guides/storage/uploads/file-limits)

## Falhas e reconciliação

Storage e PostgreSQL não compartilham uma transação. Após uma falha ou timeout, o editor pode atualizar a lista para descobrir se o arquivo foi associado. A função não apaga automaticamente objetos, pois a confirmação pode se perder depois de a transação terminar. A associação antiga de uma substituição só é removida quando a nova é confirmada no banco.

Se houver dúvida sobre um envio, o operador pode localizar a reserva pelo projeto, versão, autor e horário aproximado. Confira `attached_asset_id` para saber se a associação foi confirmada e consulte `project_assets` pelo caminho para saber se ainda há referências. Uma reserva sem associação e ainda válida pode continuar em processamento.

Para manutenção autorizada, aguarde pelo menos 24 horas e use a consulta abaixo apenas para identificar candidatos. Inclua todas as versões, inclusive rascunhos, revisões e versões anteriormente publicadas. Compare também as reservas para excluir operações em andamento. Não remova diretamente linhas de `storage.objects`.

```sql
select o.name
from storage.objects o
where o.bucket_id = 'uce-project-materials'
  and o.created_at < now() - interval '24 hours'
  and not exists (
    select 1 from public.project_assets a where a.storage_path = o.name
  )
  and not exists (
    select 1 from uce_private.material_uploads u
    where u.version_id::text || '/' || u.id::text = o.name
      and u.expires_at > clock_timestamp()
  );
```

Faça inventário e backup, confirme o ambiente e repita a checagem individual imediatamente antes de excluir pela API de Storage com credencial de servidor. Se houver associações, incerteza sobre gravações em andamento ou divergência entre os inventários, preserve o objeto. O MVP não executa exclusão física automática. A retenção do histórico de reservas deve ser definida na rotina de manutenção. Preserve as últimas 24 horas para a cota.

## Ambiente e homologação

Configure `UCE_MATERIAL_UPLOAD_ORIGINS` no servidor com as origens exatas do frontend separadas por vírgula, incluindo protocolo e porta. A função usa `SUPABASE_URL`, as chaves padrão dos mapas `SUPABASE_PUBLISHABLE_KEYS` e `SUPABASE_SECRET_KEYS` ou as credenciais legadas fornecidas pelo runtime. O Vite usa só as variáveis públicas existentes. O endpoint exige JWT também quando chamado por um cliente que não envia `Origin`.

Em uma stack descartável com as doze migrations aplicadas, sirva a função e configure o frontend para apontar para o Supabase local.

```sh
npx --yes supabase@3.6.0 start
npx --yes supabase@3.6.0 functions serve upload-project-material --env-file <arquivo-local-privado>
```

Para futura publicação autorizada, confirme `storage.allow_only_operation(text)` no destino, aplique as migrations auditadas, configure as origens e publique com a verificação de JWT habilitada.

```sh
npx --yes supabase@3.6.0 functions deploy upload-project-material --remote=PROJECT_REF
```

1. Envie arquivos válidos abaixo e exatamente no limite e recuse os que o excedam. Tente enviar como visitante, conta pendente, conta desativada, professor ou estudante sem edição. Confirme que gravações diretas no bucket e associações fora do fluxo são recusadas.
2. Substitua uma imagem numa revisão. Compare os caminhos antes e após. Envie para avaliação e confirme que o professor vê a substituição, enquanto o visitante ainda vê a publicação anterior. Aprove e confirme o link e os arquivos públicos. Remova uma associação em nova revisão e confirme que as publicações anteriores mantêm o objeto.
3. Em ambiente descartável, simule falha ou perda de resposta após o upload. Revogue a edição ou submeta a versão entre a gravação e a associação e confirme que as permissões são revalidadas. Confira os objetos órfãos pela consulta e valide as cotas usando fixtures.
4. Para um teste HTTP opt-in, use `UCE_TEST_MATERIAL_ENABLE=1`, `UCE_TEST_MATERIAL_PROJECT_ID`, `UCE_TEST_PUBLISHABLE_KEY`, e e-mail e senha das contas locais via `UCE_TEST_STUDENT_EMAIL`, `UCE_TEST_STUDENT_PASSWORD`, `UCE_TEST_TEACHER_EMAIL` e `UCE_TEST_TEACHER_PASSWORD`. Execute `node --test tests/materials-local.test.mjs`. O teste modifica a versão em trabalho do projeto descartável. Use `UCE_TEST_API_URL` se a API de teste estiver em outra porta local.

## BUG-001 · Diagnóstico de leitura na homologação remota

O Dashboard baixou e abriu o PNG registrado com 897.750 bytes. Os logs do Storage remoto `1.100.1-version.1` mostraram 17 falhas em `/object/info/…`, com papel `authenticated`, identidade correta do estudante e operação `object.get_authenticated_info`. No SQL remoto, a conta estava aprovada, o vínculo e os helpers de versão e material retornaram verdadeiro. Sob RLS, o metadado ficou visível ao simular `object.get_authenticated` e oculto ao simular `object.get_authenticated_info`. A migration 02 só admitia a primeira operação, causando `NoSuchKey` no GET de metadados. [Permissões e operações](https://supabase.com/docs/guides/storage/security/permissions) · [Lista de operações da versão 1.100.1](https://github.com/supabase/storage/blob/v1.100.1/src/http/routes/operations.ts)

`ProjectMaterials` usa o cliente autenticado nas páginas privadas e o cliente sem sessão na página pública. O SDK instalado usa `/object/…` para `.download()` sem transformação e `/object/info/…` para `.info()`. As duas rotas de bytes compartilham a operação de download e leem internamente os metadados na mesma operação. O GET de metadados observado é uma requisição distinta. O código do Portal e o SDK instalado não mostram uma chamada a `.info()` pelo fluxo de galeria. O iniciador dos GETs de metadados e os HTTP 400 reportados nas rotas de bytes ainda exigem correlação separada pela coluna **Initiator** do navegador, horário e ID de requisição nos logs do Storage. [Download privado](https://supabase.com/docs/guides/storage/serving/downloads) · [API de metadados](https://supabase.com/docs/reference/javascript/storage-from-info) · [Rota de bytes](https://github.com/supabase/storage/blob/v1.100.1/src/http/routes/object/getObject.ts) · [Rota de metadados](https://github.com/supabase/storage/blob/v1.100.1/src/http/routes/object/getObjectInfo.ts)

A [migration 14](../supabase/migrations/20261211001400_material_object_info.sql) usa `storage.allow_any_operation(text[])` para admitir exatamente `object.get_authenticated` e `object.get_authenticated_info` nas duas políticas permissivas e nas duas restritivas. O helper normaliza o prefixo `storage.`. As duas operações exigem a mesma autorização para o caminho exato do arquivo. Visitantes só acessam materiais da publicação atual. Estudantes aprovados e vinculados, professores responsáveis e administradores aprovados também acessam materiais privados de versões autorizadas. Listagem, assinatura, HEAD, transformação, escrita direta e operações sem contexto continuam bloqueadas. A migration altera apenas políticas de SELECT. [Helpers do Storage](https://supabase.com/docs/guides/storage/schema/helper-functions)

### Aplicação e homologação após auditoria

Confirme no SQL Editor que `to_regprocedure('storage.allow_any_operation(text[])')` encontra a função. Siga o [procedimento da CLI 3.6.0](./DATABASE.md#aplicação-em-um-projeto-supabase) e confira no dry-run que a única migration pendente é `20261211001400`. Aplique após autorização para o ambiente escolhido.

1. Execute [diagnose_storage_read.sql](../supabase/tests/diagnose_storage_read.sql) no SQL Editor autorizado. Substitua o UUID zero pelo ID do estudante confirmado pelo Auth para a mesma sessão e o caminho de exemplo pelo `storage_path` exato do objeto. O script usa uma transação somente de leitura e simula as operações com RLS ativa. Após a aplicação, ambos os GETs devem admitir o metadado do caminho autorizado. As simulações de listagem, assinatura e ausência de operação devem recusá-lo.
2. Para a sondagem HTTP, configure `UCE_STORAGE_PROBE_URL` com a origem HTTPS, `UCE_STORAGE_PROBE_PATH` com o caminho exato e `UCE_STORAGE_PROBE_PUBLISHABLE_KEY` com a chave publicável. Forneça sessões de homologação já autorizadas em `UCE_STORAGE_PROBE_STUDENT_JWT`, `UCE_STORAGE_PROBE_TEACHER_JWT`, `UCE_STORAGE_PROBE_ADMIN_JWT` e `UCE_STORAGE_PROBE_OUTSIDER_JWT`. Mantenha os tokens fora do histórico e de mensagens compartilhadas.

```powershell
$env:UCE_STORAGE_PROBE_ENABLE = '1'
node tests/storage-http-probe.mjs
```

A sondagem faz apenas GET e identifica separadamente as duas rotas de download e a rota de metadados. Também verifica a sessão no Auth e a visibilidade da associação no PostgREST. A saída contém status, códigos selecionados, indicadores, ID da requisição quando disponível e MIME e tamanho do arquivo baixado.

| Cenário                                                                      | Aceite HTTP                                                                                 |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| PNG pendente para estudante vinculado, professor responsável e administrador | Metadados e bytes acessíveis. O PNG abre e o tamanho corresponde ao registro.               |
| PNG pendente para visitante ou estudante sem vínculo                         | Operação de metadados e download recusados.                                                 |
| PNG e PDF publicados para visitante                                          | Metadados e bytes acessíveis. A galeria abre a imagem e oferece o PDF para download.        |
| Revisão em andamento                                                         | Materiais da publicação continuam acessíveis. Arquivo novo permanece privado até aprovação. |
| Listagem, geração de URL assinada e HEAD                                     | Nenhum objeto do bucket disponível por essas operações para o cliente.                      |

Se o GET de metadados passar e o de bytes continuar falhando, use o ID de cada requisição para investigar o download original de forma independente. O aceite do BUG-001 requer a galeria e o download reais após aplicação da migration.
