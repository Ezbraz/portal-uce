# Catálogo público

A inicial e o catálogo usam um cliente Supabase anônimo com a URL e a chave publicável. O cliente de catálogo é independente da sessão do navegador. O mural conserva suas fixtures.

| Consulta          | Comportamento                                                                                                                                                                                            |
| ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projetos recentes | `published_projects` por `published_at DESC, id ASC`, até três projetos.                                                                                                                                 |
| Catálogo          | `published_projects` por `created_at DESC, id ASC`, páginas de 12 e contagem exata.                                                                                                                      |
| Filtros           | Disciplina em `disciplines`, período em `academic_terms` e professores em `published_project_professors`. Períodos anteriores permanecem consultáveis.                                                   |
| Detalhe           | Versão aprovada em `published_projects`, incluindo nomes do snapshot. Materiais em `published_project_assets` filtrados pelo projeto e pela mesma versão.                                                |
| Storage           | `download()` no bucket privado `uce-project-materials`, com chave publicável e políticas existentes. O navegador libera as URLs de objeto da galeria ao sair e as de documentos após iniciar o download. |

A URL aceita `q`, `disciplina`, `professor`, `periodo` e `pagina`. Os três filtros de referência aceitam UUID e podem ser combinados. Nova busca ou filtro volta à primeira página. A busca é aplicada ao enviar o formulário, com até 120 caracteres e oito termos. A normalização mantém letras e números e converte pontuação e curingas em separadores. Cada termo usa `ILIKE` como condição independente no texto da versão publicada. A busca ignora maiúsculas e minúsculas e diferencia acentos. [Sintaxe de filtro do PostgREST](https://docs.postgrest.org/en/v16/references/api/url_grammar.html)

Consultas em andamento são canceladas ao trocar de filtros ou sair da página. Uma falha de conexão oferece nova tentativa. Se a versão for substituída entre a leitura do detalhe e a dos materiais, a primeira resposta pode aparecer temporariamente sem anexos. O filtro por versão impede combinar texto de uma publicação com arquivos de outra.

As listas de opções e de materiais respeitam o limite de linhas configurado na Data API. A paginação de projetos usa deslocamento, então publicações simultâneas podem alterar os resultados entre páginas.

## Migration e homologação

A migration `20261211000700_public_catalog.sql` acrescenta data de cadastro e texto de busca à view publicada e inclui uma projeção de professores baseada nessa mesma view. Os grants de leitura continuam públicos e as políticas de publicação e Storage continuam vigentes. A versão 07 é pré-requisito para o catálogo completo. Em um ambiente descartável, siga o procedimento de [migrations](./DATABASE.md), incluindo a checagem do Storage.

Defina `UCE_TEST_CHROME_PATH` com o executável do Chromium e execute `node --test tests/catalog-browser.test.mjs` para testar a interface com API simulada no loopback. A suíte SQL em `supabase/tests/portal_uce.sql` verifica as projeções, o isolamento de rascunhos e as políticas. Na stack completa, confirme a detecção das relações pelo PostgREST e teste o download autorizado pelo Storage com a chave publicável.

A galeria pública oferece ampliação por teclado e mantém legendas. Os PDFs são baixados como arquivos. Durante uma revisão, as alterações de materiais ficam privadas até a aprovação. [Materiais](./MATERIALS.md)
