# Mural de propostas

`/propostas` consulta `approved_proposals` com o cliente anônimo. Cada palavra da busca precisa aparecer no título ou na descrição. A busca aceita até oito palavras de uma entrada de até 120 caracteres, ignora maiúsculas e minúsculas e segue a comparação de acentos do banco. Só letras e números passam para as expressões PostgREST. Os parâmetros `q`, `tipo`, `situacao`, `ordem` e `pagina` preservam a consulta. A listagem usa contagem exata, páginas de 12 registros e ordenação por data de envio com desempate por ID.

`/propostas/:id` consulta a mesma projeção por UUID. O detalhe mostra título, descrição, tipo, data de envio (UTC) e situação de desenvolvimento. Propostas pendentes, rejeitadas ou inexistentes ficam indisponíveis. O React renderiza os textos dos visitantes como texto. O detalhe também permite manifestar interesse com uma conta elegível e mostra o vínculo quando o projeto está publicado. [Interesse, seleção e desenvolvimento](./INTERESTS_AND_SELECTION.md)

## Recebimento e moderação

Em `/propostas/nova`, o visitante escolhe entre sugestão de tema e solicitação de projeto ou serviço. O título aceita até 200 caracteres e a descrição até 12.000. Nome e e-mail de contato são opcionais e limitados a 120 e 254 caracteres, respectivamente. Um envio aceito entra como pendente de moderação e disponível do ponto de vista do desenvolvimento. A aprovação publica a proposta no mural. O envio não garante execução.

Os campos opcionais de contato são uma decisão provisória enquanto o ART_01 é validado. Quando informados, são gravados exclusivamente em `proposal_contacts`. Só administradores aprovados consultam esses campos via RLS. O painel `/admin/propostas` começa com propostas pendentes e permite filtrar por tipo, situação de moderação e dia de envio em UTC. Após confirmação, `moderate_proposal` aprova ou rejeita registros pendentes. A moderação deve rejeitar propostas que incluam dados privados no título ou na descrição. A política de retenção dos contatos e os critérios institucionais de moderação ainda precisam de validação.

## Edge Function e proteção

A infraestrutura compartilhada encerra a leitura do corpo após dez segundos, antes de enviar conteúdo incompleto ao banco.

`receive-proposal` reutiliza a infraestrutura de CORS, leitura limitada, chamada ao banco e respostas genéricas de comentários. `verify_jwt = false` fica nos endpoints de ingresso público. A função aceita POST JSON e OPTIONS. O handler valida a lista exata de campos, tipo, texto, contatos e campo-armadilha. Campos de situação são recusados. O limite de 160 KiB suporta 12.000 caracteres Unicode inclusive quando pares substitutos são escapados em JSON. O limite de comentários permanece em 20 KiB.

A migration 10 cria `ingest_public_proposal` com execução restrita a `service_role` na API. O contador persistente usa uma janela fixa de um minuto e uma cota provisória de 12 tentativas válidas por minuto em todo o mural. A gravação por `receive_proposal` e o consumo da cota ocorrem na mesma transação. A cota de propostas é independente das cotas de comentários. O excesso recebe HTTP 429. A função não usa IP nem identificadores arbitrários do cliente para aplicar a cota.

CORS limita navegadores por origem. Clientes fora do navegador podem imitar essa origem e consumir a cota compartilhada. Também pode haver picos nas viradas de minuto. Antes da abertura pública, homologue sob carga e use CAPTCHA verificado no servidor ou proteção equivalente no gateway. Se houver timeout após o banco aceitar um envio, uma repetição pode gerar duplicata pendente.

## Configuração

Configure `UCE_PUBLIC_INGRESS_ORIGINS` com as origens exatas do frontend separadas por vírgulas, incluindo protocolo e porta quando aplicável. A função usa `SUPABASE_URL` e a chave `default` de `SUPABASE_SECRET_KEYS` injetadas pelo runtime, com suporte a `SUPABASE_SERVICE_ROLE_KEY` em ambientes legados. O frontend continua usando apenas a URL e a chave publicável. Mantenha o arquivo de ambiente local da função privado.

Na stack descartável, confira a aplicação das dez migrations e sirva a função localmente.

```sh
npx --yes supabase@3.6.0 start
npx --yes supabase@3.6.0 functions serve receive-proposal --env-file <arquivo-local-privado>
```

Em uma futura publicação autorizada, aplique as migrations pendentes ao destino auditado e configure as origens autorizadas antes de publicar a função.

```sh
npx --yes supabase@3.6.0 functions deploy receive-proposal --remote=PROJECT_REF --no-verify-jwt
```

## Roteiro de homologação

1. Envie os dois tipos como visitante na stack local, um sem contatos e outro com contatos fictícios. Confira que os dois ficam ausentes do mural e da consulta por UUID até aprovação.
2. Como administrador, filtre por tipo, situação e data. Aprove um envio e rejeite o outro. Confira que só o aprovado aparece no mural e no detalhe, sem dados de contato. Como professor e estudante, confirme a proteção da rota, das tabelas e da RPC.
3. Teste busca, filtros combinados, ordenação, paginação e nova tentativa após falha. Use descrição Unicode de 12.000 caracteres, conteúdo com marcação literal e envios acima dos limites.
4. Em uma janela UTC isolada, confira o 429 após 12 envios válidos. Teste concorrência real, retorno na janela seguinte, persistência após reiniciar a função e independência da cota de comentários.
