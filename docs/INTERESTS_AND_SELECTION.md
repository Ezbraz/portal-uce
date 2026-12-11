# Interesse, seleção e desenvolvimento

Na página pública `/propostas/:id`, estudantes e professores com conta aprovada podem registrar interesse numa proposta aprovada. Visitantes recebem um link para entrar e contas pendentes podem consultar sua situação. O botão envia somente `proposal_id` para `interests`. O banco define o autor com `auth.uid()` e registra a data. A restrição única por proposta e perfil resolve duplicatas, inclusive quando duas abas enviam simultaneamente. A interface trata `23505` como interesse já existente. A consulta pública não informa quantidade nem identidade de interessados.

`/estudante/interesses` e `/professor/interesses` mostram os interesses próprios, com busca por título e descrição, filtros por tipo e situação e páginas de 12 registros por data de manifestação. `/admin/interesses` permite buscar pelo título da proposta e filtrar pelo papel atual do interessado e pelo intervalo de datas em UTC. Esse painel apresenta nome, papel, data e situação, além do título. A RLS de `interests` continua limitando o acesso e a base não recebe matrícula, contato ou dado acadêmico nessas consultas.

## Seleção e desenvolvimento

`/professor/propostas` e `/admin/propostas/selecionar` mostram propostas aprovadas e disponíveis. O professor escolhe um projeto sob sua responsabilidade. O administrador pode escolher qualquer projeto. O painel solicita confirmação e executa `select_proposal`. A seleção registra o autor, vincula um projeto existente e muda a situação para Em avaliação na mesma transação. Um bloqueio na proposta serializa seleções da mesma proposta. Sua chave única em `proposal_projects` garante um só vínculo.

O detalhe privado de um projeto mostra suas propostas vinculadas para quem tem acesso ao projeto. O professor responsável e o administrador podem avançar com confirmação por `advance_proposal`. A manifestação de interesse não é pré-requisito para selecionar uma proposta.

| Situação de origem | Situação de destino | Operação                           |
| ------------------ | ------------------- | ---------------------------------- |
| Disponível         | Em avaliação        | Selecionar e vincular a um projeto |
| Em avaliação       | Em desenvolvimento  | Iniciar desenvolvimento            |
| Em desenvolvimento | Concluída           | Concluir proposta                  |

A situação de moderação continua independente. O mural e o detalhe público leem a situação de desenvolvimento registrada no banco. A view `published_proposal_projects` expõe somente os IDs da proposta aprovada e do projeto publicado. Um vínculo com um rascunho fica restrito ao projeto privado. Após a publicação, o detalhe da proposta pode exibir o link.

## Permissões e decisões provisórias

A migration 11 cria `proposal_interest_details` e `project_proposal_details` com `security_invoker`, para preservar as políticas das tabelas de origem. A projeção pública tem predicados explícitos de publicação e concede apenas leitura a `anon` e `authenticated`. Nenhuma projeção retornada por esse fluxo contém dados de contato. A seleção e as transições usam as RPCs e autorizações existentes.

O fluxo permite uma manifestação por perfil e proposta e um projeto por proposta. Retirada de interesse, desvinculação, reabertura e critérios institucionais para conclusão dependem de definição posterior. O avanço já registrado permanece público mesmo quando o projeto vinculado ainda é rascunho. Só o vínculo fica privado até a publicação.

## Homologação em ambiente descartável

1. Aplique as onze migrations localmente. Abra uma proposta aprovada como visitante e como estudante pendente e confira as orientações e o bloqueio. Como estudante e professor aprovados, envie interesse, recarregue e confira a lista própria. Repita com duas abas. Na API, confirme que `profile_id` e `created_at` enviados pelo cliente são recusados.
2. Filtre os interesses na administração por proposta, papel e período. Compare com as listas de estudante e professor para confirmar o isolamento. Confira que nenhum contato ou dado acadêmico é retornado.
3. Selecione uma proposta como professor responsável. Confirme a recusa para um projeto de outro responsável. Repita como administrador e com uma proposta sem interesses prévios. Confira que só as duas transições seguintes são aceitas.
4. Vincule uma proposta a um rascunho e confirme que o mural exibe a situação, mas o detalhe público não apresenta o vínculo. Publique o projeto e confira o link. Valide as mensagens após falhas de conexão e nova tentativa.

O teste de concorrência em `tests/proposal-selection-local.test.mjs` faz duas chamadas via PostgREST, uma por professor e outra por administrador, para a mesma proposta com projetos distintos. Ele altera a proposta informada, portanto use uma proposta aprovada e disponível criada para essa execução dentro de uma stack descartável. Prepare dois projetos diferentes, sendo o primeiro sob responsabilidade do professor de teste, e configure as variáveis abaixo no ambiente. Use `UCE_TEST_API_URL` se a stack não estiver em `http://127.0.0.1:54321`. A suíte aceita apenas endereços de loopback.

- `UCE_TEST_SELECTION_ENABLE=1` e `UCE_TEST_PUBLISHABLE_KEY`
- `UCE_TEST_TEACHER_EMAIL`, `UCE_TEST_TEACHER_PASSWORD`, `UCE_TEST_ADMIN_EMAIL` e `UCE_TEST_ADMIN_PASSWORD`
- `UCE_TEST_SELECTION_PROPOSAL_ID`, `UCE_TEST_SELECTION_TEACHER_PROJECT_ID` e `UCE_TEST_SELECTION_ADMIN_PROJECT_ID`

```sh
node --test tests/proposal-selection-local.test.mjs
```
