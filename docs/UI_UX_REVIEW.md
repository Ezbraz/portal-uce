# Revisão visual, acessibilidade e usabilidade

A página inicial aprovada serviu como referência para o refinamento. A etapa preservou a paleta, Geist, a ilustração e os padrões de espaçamento, cartões e estados do portal. A revisão usou WCAG 2.2 AA como referência. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

## Problemas e correções

| Problema encontrado                                                                                   | Correção                                                                                                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| As entradas das áreas privadas repetiam links do menu sem contextualizar a próxima tarefa.            | Foram criados atalhos de trabalho por papel. O painel do estudante abre diretamente a lista de projetos aguardando avaliação e a criação de rascunho.                                                                                                                                               |
| A inclusão na equipe exigia um UUID digitado.                                                         | A busca usa o início do nome de estudantes aprovados ainda fora da equipe. A migration 13 restringe os resultados ao professor responsável e à administração de um projeto com equipe editável. A projeção de referência fica limitada a professores, e a mutação continua em `set_project_member`. |
| Campos obrigatórios e filtros opcionais tinham indicação inconsistente.                               | Campos exigidos ganham indicação visual e marcação nativa. Os contatos opcionais e filtros de data deixaram de ser anunciados como obrigatórios. Erros locais mantêm associação ao campo e anúncio.                                                                                                 |
| Submissão, ajustes e publicação usavam confirmações nativas sem contexto sobre as consequências.      | Esses três fluxos usam diálogo Radix com foco inicial no cancelamento, navegação por teclado e fechamento com Escape. As confirmações nativas dos demais fluxos foram avaliadas e mantidas nesta etapa para limitar a mudança.                                                                      |
| O seletor de arquivos podia alargar o editor em telas pequenas.                                       | O formulário e seus controles passam a respeitar a largura da coluna, inclusive com botões de materiais e textos longos.                                                                                                                                                                            |
| As duas seções de Meu perfil usavam a mesma chave React para estudantes.                              | As seções agora têm chaves distintas.                                                                                                                                                                                                                                                               |
| Títulos longos podiam ampliar o cabeçalho e a lista de projetos filtrada não oferecia saída imediata. | Títulos e breadcrumbs permitem quebra de palavras. A lista preserva a situação na URL e o vazio filtrado oferece “Limpar filtro”.                                                                                                                                                                   |
| O bundle inicial carregava páginas privadas que o visitante ainda não havia aberto.                   | As páginas usam imports dinâmicos do React Router. O editor possui um limite adicional de carregamento sob demanda. O SDK Supabase está em chunk independente e a seleção de propostas deixou de buscar a lista de orientadores que não utiliza.                                                    |

As consultas de catálogo e projeto cancelam requisições ao mudar de contexto. A galeria mantém a liberação de object URLs, a área reservada para as imagens e a decodificação assíncrona. Downloads continuam passando pelas políticas vigentes.

## Páginas revisadas

| Área          | Cobertura                                                                                                    |
| ------------- | ------------------------------------------------------------------------------------------------------------ |
| Pública       | Inicial, catálogo, projeto publicado, mural, proposta, envio, Sobre e 404                                    |
| Conta         | Entrar, cadastro, recuperação, redefinição, confirmação de e-mail, conta pendente, acesso bloqueado e perfil |
| Estudante     | Painel, projetos, criação, detalhe, editor e interesses                                                      |
| Professor     | Painel, projetos próprios, avaliações, detalhe e equipe, comentários, seleção e interesses                   |
| Administração | Painel, usuários, períodos, comentários, projetos e detalhe, propostas, seleção e interesses                 |

As suítes Chromium usam API simulada em loopback com dados sintéticos. Com `UCE_TEST_UI_REVIEW=1`, a suíte usa o build servido pelo Vite Preview e grava capturas e relatórios em `coverage/ui-review/`. A auditoria mede overflow em 375, 768, 1024 e 1440 px. O axe-core roda a 1440 px nas rotas auditadas, a 375 px nas páginas com captura e no diálogo de submissão. A suíte verifica foco por teclado e movimento reduzido no menu, cancelamento do diálogo, abertura da galeria e etapas dos fluxos existentes.

A rodada final cobriu 38 rotas em 39 cenários, com 156 verificações de largura nas páginas e quatro no diálogo. Nenhum overflow horizontal da página ou erro de console apareceu nos cenários auditados. O axe-core 4.14.1 não apontou violações nas 53 verificações automatizadas. O diálogo registrou um item manual de foco em região oculta, que requer revisão complementar com tecnologia assistiva.

## Bundle

Medições da saída do Vite em kB decimais. O SDK permanece necessário na abertura para a sessão e os dados públicos.

| Medida                                           |  Etapa 10 |  Etapa 11 |
| ------------------------------------------------ | --------: | --------: |
| Chunk principal minificado                       | 883,17 kB | 395,48 kB |
| Chunk principal gzip                             | 259,27 kB | 123,31 kB |
| JavaScript no carregamento inicial, com preloads | 883,17 kB | 659,56 kB |
| JavaScript inicial gzip, com preloads            | 259,27 kB | 198,22 kB |
| Aviso de chunk acima de 500 kB                   |  Presente |   Ausente |

## Dados demonstrativos e execução

Em uma stack Supabase local descartável com as migrations aplicadas, crie três contas sintéticas no Auth com nomes de exibição **Estudante de Demonstração**, **Docente de Demonstração** e **Administração de Demonstração**. Use e-mails fictícios, como `estudante.demo@example.invalid`, e senhas de teste definidas no ambiente local. Confirme os e-mails manualmente. Prepare o administrador pelo procedimento de primeiro acesso e use a administração de usuários para aprovar o estudante e atribuir o papel ao docente. [Autenticação e provisionamento](./AUTHENTICATION.md)

Execute a fixture separada em uma base descartável. Use os três UUIDs das contas de demonstração. A fixture cria um projeto publicado com link de material, um rascunho para testar arquivos, comentários em moderação e propostas nas quatro situações públicas. Para imagens e PDF, use os arquivos sintéticos do teste de materiais ou faça o envio pelo editor e aprove a revisão localmente. A fixture já rotula os exemplos como demonstração e interrompe uma segunda aplicação.

```sh
psql -h 127.0.0.1 -p 54322 -U postgres -d postgres -v demo_student=UUID -v demo_professor=UUID -v demo_admin=UUID -f supabase/seeds/homologacao.sql
```

Para executar a auditoria visual, instale as dependências com `npm ci`, configure `UCE_TEST_CHROME_PATH` e `UCE_TEST_UI_REVIEW=1` e rode:

```sh
node --test tests/project-workflow-browser.test.mjs
```

## Limitações

A verificação com axe-core cobre o DOM dos estados renderizados. Conformidade integral, testes com leitores de tela, contraste de conteúdo variável e revisão humana de ordem de leitura continuam pendentes. A homologação integrada com Supabase, Auth e Storage reais também continua pendente.
