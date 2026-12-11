# Autenticação e contas

O Portal UCE usa Supabase Auth com e-mail e senha. O cliente em `src/services/supabase.ts` usa a URL e a chave publicável. As seis migrations existentes fornecem o trigger de cadastro, RLS para perfis e dados acadêmicos e a RPC `set_account_access`.

## Sessão e autorização

O `AuthProvider` restaura a sessão com o SDK, mantém uma inscrição para os eventos de sessão e a limpa ao desmontar. O callback de sessão é síncrono. A consulta de perfil acontece depois, pode ser cancelada e só autoriza a interface se corresponder ao token e à revisão atuais. O perfil é revalidado quando a aba volta a ficar visível, quando o token muda e quando o usuário pede atualização.

O SDK persiste a sessão no navegador. O portal diferencia inicialização, consulta de perfil, sessão encerrada, falha de conexão e acesso indisponível. A RLS esconde perfis desativados de seus titulares. A interface trata perfil ausente ou inacessível com a mesma mensagem, enquanto uma falha de leitura oferece nova tentativa. A ação **Sair** encerra a sessão atual.

| Rota                                                       | Acesso                                                                                       |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `/entrar`, `/cadastro`                                     | Visitantes. Quem já tem sessão é encaminhado conforme a situação da conta.                   |
| `/recuperar-senha`, `/confirmar-email`, `/redefinir-senha` | Fluxos por e-mail. A troca de senha exige sessão iniciada por um link de recuperação válido. |
| `/aguardando-aprovacao`                                    | Estudante pendente, com edição de dados acadêmicos, atualização de situação e saída.         |
| `/situacao-conta`                                          | Sessão sem perfil legível ou com erro na consulta ao perfil.                                 |
| `/estudante`, `/professor`, `/admin`                       | Conta aprovada com o papel correspondente. Um papel diferente é direcionado à própria área.  |
| `/perfil`                                                  | Conta aprovada. Estudantes também consultam e editam seus dados acadêmicos.                  |
| `/admin/usuarios`                                          | Administrador aprovado. O banco também verifica a autorização em cada consulta e mutação.    |

O catálogo e o mural continuam acessíveis sem sessão. O mural conserva conteúdo demonstrativo. [Catálogo público](./CATALOG.md)

## Cadastro e aprovação

1. O formulário recebe nome, e-mail, matrícula, curso e senha com confirmação. O Auth recebe e-mail, senha e nome de exibição. O trigger atribui `student` e `pending`.
2. O SDK verifica o link de confirmação. Quando o cadastro retorna sem sessão, matrícula e curso são digitados novamente após entrar. Esses dados ficam em `profile_academic_data`. A gravação atualiza a linha existente ou insere a primeira linha, preservando a coluna `profile_id` em edições.
3. Em `/admin/usuarios`, use **Estudantes pendentes** e expanda a conta para revisar os dados acadêmicos disponíveis. Selecione **Aprovada** ou **Desativada** e confirme a ação. O mesmo fluxo permite desativar e reativar contas. A listagem consulta perfis e dados acadêmicos sob RLS.
4. O estudante pode usar **Atualizar situação**. Depois da aprovação, o portal abre sua área. Contas desativadas perdem o acesso na interface quando o perfil é revalidado. A RLS bloqueia operações privadas assim que a desativação é gravada.

A RPC impede que um administrador mude o próprio acesso e protege vínculos acadêmicos quando a mudança de papel é incompatível. A interface exige a confirmação de identidade e convite ao atribuir papéis privilegiados.

## Configuração do Supabase

No Dashboard do destino, habilite o provedor de e-mail e a confirmação de e-mail. Configure o Site URL com a origem exata do portal, sem barra final. Em **Authentication → URL Configuration**, autorize as duas URLs para cada origem usada.

| Ambiente                | Confirmação                             | Redefinição                             |
| ----------------------- | --------------------------------------- | --------------------------------------- |
| Local                   | `http://localhost:5173/confirmar-email` | `http://localhost:5173/redefinir-senha` |
| Local por IP            | `http://127.0.0.1:5173/confirmar-email` | `http://127.0.0.1:5173/redefinir-senha` |
| Homologação ou produção | `https://SEU_HOST/confirmar-email`      | `https://SEU_HOST/redefinir-senha`      |

Em **Authentication → Email Templates**, instale os modelos de `supabase/templates/`. Use `confirmation.html` para **Confirm signup**, `recovery.html` para **Reset password** e `invite.html` para **Invite user**. A configuração local já aponta para esses arquivos. Os modelos usam `TokenHash` para que o SDK verifique o link na rota do portal. Confirmação e recuperação usam `RedirectTo`. O convite manual usa o Site URL. [Modelos de e-mail do Supabase](https://supabase.com/docs/guides/auth/auth-email-templates)

Os links são de uso único. O portal remove o token da barra de endereço após capturá-lo. A sessão de recuperação é marcada por identificador de sessão, inclusive para recarga e entre abas. Ao concluir a redefinição, o portal encerra essa sessão e pede novo login. A proteção de navegação complementa a RLS. O pedido público de recuperação dá a mesma resposta para contas existentes e inexistentes.

## Primeiro administrador e convites seguintes

Um operador autorizado convida a pessoa pelo Supabase Auth, confere sua identidade e e-mail verificado e confirma o UUID no Dashboard. Com o UUID verificado, execute o bootstrap transacional descrito em [Primeiro administrador](./DATABASE.md#primeiro-administrador). O bootstrap exige que ainda não haja outro administrador aprovado. A pessoa convidada pode usar a recuperação para definir sua senha.

Para professores e administradores seguintes, faça o convite pelo Dashboard, valide identidade e e-mail, e só então altere papel e situação em `/admin/usuarios`. O envio de convites privilegiados continua manual, portanto o RF-020 permanece parcial.

## Homologação isolada

Inicie uma stack local descartável com `npx --yes supabase@3.6.0 start`. Se precisar reconstruir essa base, use `npx --yes supabase@3.6.0 db reset` sem destino remoto. Configure o Vite com a URL e a chave publicável fornecidas pela stack local. O Mailpit normalmente está em `http://127.0.0.1:54324`. [Testes de Auth local no Supabase](https://supabase.com/docs/guides/auth/testing-auth-flows)

| Cenário                                                     | Resultado esperado                                                                                                                                         |
| ----------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Cadastro e tentativa de login antes da confirmação          | Sem sessão autorizada. O e-mail capturado contém o link de confirmação.                                                                                    |
| Confirmar e completar dados                                 | A conta aparece como pendente. Os dados acadêmicos são gravados na tabela privada.                                                                         |
| Aprovar, sair e entrar novamente                            | O estudante abre `/estudante`. Recarregar mantém a sessão válida e sair devolve o visitante a Entrar.                                                      |
| Acessar área de outro papel ou tentar mudar o próprio papel | A interface direciona à área própria. UPDATE direto de papel e autoatribuição pela RPC falham.                                                             |
| Desativar e reativar                                        | A conta desativada vê acesso indisponível. A reativação restaura o acesso ao papel existente após nova consulta.                                           |
| Recuperar senha                                             | O pedido público tem resposta neutra. Um link válido abre a redefinição. Link expirado, consumido ou ausente impede a troca. A conclusão exige novo login. |
| Perder a conexão e expirar a sessão                         | A falha de consulta permite tentar novamente. Quando a sessão e sua renovação falham, o portal volta a Entrar.                                             |

`tests/auth-browser.test.mjs` exercita a interface e o SDK contra um servidor HTTP simulado no loopback e bloqueia requisições externas. Defina `UCE_TEST_CHROME_PATH` com o executável do Chrome ou Chromium e rode `node --test tests/auth-browser.test.mjs`.

`tests/auth-local.test.mjs` usa Auth, RLS, a RPC e o Mailpit da stack real. Prepare o primeiro administrador na base descartável. Defina `UCE_TEST_ENABLE=1`, `UCE_TEST_PUBLISHABLE_KEY`, `UCE_TEST_ADMIN_EMAIL` e `UCE_TEST_ADMIN_PASSWORD` com valores locais. Os destinos opcionais `UCE_TEST_API_URL`, `UCE_TEST_MAILPIT_URL` e `UCE_TEST_APP_URL` são restritos a loopback. Rode `node --test tests/auth-local.test.mjs`. A suíte cria uma conta fictícia com endereço único na base local.

A configuração de SMTP personalizado foi adiada para a etapa 13 por decisão do solicitante. A homologação inicial usa contas de teste confirmadas manualmente.
