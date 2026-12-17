# Controles de segurança do MiniDesk

## Cobertura dos testes da API

Com base nas [recomendações da Fase 2](recomendacoes-appsec.md#cobertura-dos-testes-automatizados), o time de AppSec incluiu nos [testes automatizados da API](../test/api/api.test.js) as cinco verificações abaixo.

| Regra de segurança | O que o teste verifica |
| --- | --- |
| Listagem por proprietário | Cada um dos dois usuários com o papel de `colaborador` recebe um chamado. O `owner_id` corresponde ao `id` retornado por `/api/me` na respectiva sessão. |
| Encerramento por papel | Quando um usuário com o papel de `colaborador` tenta encerrar o próprio chamado, a API retorna `403` e o chamado continua `aberto` na consulta seguinte. |
| Login com senha inválida | Após o `401` no login, o mesmo cliente preserva eventuais cookies e também recebe `401` ao consultar `/api/me`. |
| Edição após encerramento | Após a recusa da edição (`409`), uma nova consulta confirma que o chamado continua `encerrado`, com o mesmo título e a mesma descrição do momento do encerramento. |
| Proprietário após edição permitida | Após editar e consultar o próprio chamado, o colaborador vê o título atualizado e o mesmo `owner_id` da criação. |

## Integração contínua e análise estática

O GitHub Actions executa dois workflows quando um PR para a `main` é aberto, reaberto ou recebe novos commits. Com os testes e a análise estática em workflows separados, fica mais fácil identificar qual verificação falhou e conceder a cada uma somente as permissões necessárias.

| Workflow | Execução | Permissões |
| --- | --- | --- |
| [Testes automatizados](../.github/workflows/tests.yml) | Usa o Node.js do [package.json](../package.json), instala as dependências com `npm ci` e prepara o Chromium. O check `Testes da API` roda os [testes da API e E2E](aplicacao.md#testes) com `npm test`. O SQLite em memória dispensa o `npm run init-db`. | `contents: read` |
| [CodeQL](../.github/workflows/codeql.yml) | Analisa o JavaScript sem compilação e publica os resultados no GitHub Code Scanning. Também roda a cada `push` na `main` para manter uma referência de comparação para os próximos PRs. | `contents: read` e `security-events: write` |

### Escolha do CodeQL

Entre o [CodeQL](https://github.com/github/codeql-action) e o Semgrep, AppSec escolheu o CodeQL pela integração nativa com o GitHub, que permite fazer a triagem dos alertas no próprio PR. Para versionar o workflow junto com o código, o time optou pela configuração avançada em YAML e manteve as [consultas padrão](https://docs.github.com/en/code-security/concepts/code-scanning/codeql/codeql-query-suites) para priorizar a precisão dos alertas.

Como prática adicional, vale executar o [CodeQL](https://docs.github.com/en/code-security/concepts/code-scanning/codeql/codeql-cli) localmente antes da integração para conhecer os alertas do código legado.

## Resultados dos checks

Os dois workflows geraram três verificações na aba [Checks do PR #1](https://github.com/jotavioms/minidesk-appsec-lab/pull/1/checks).

- O job **Testes da API** executou os nove testes sem falhas.
- O job **Análise estática de segurança** publicou os resultados do CodeQL no GitHub Code Scanning.
- O check **CodeQL** não apontou novos alertas nas alterações do PR.

## Critérios para integrar mudanças à `main`

Os critérios de bloqueio do merge (*security gate*) foram configurados diretamente no GitHub, no conjunto de regras **Proteção da main** (Ruleset). Como o [GitHub](https://docs.github.com/en/rest/repos/rules#update-a-repository-ruleset) exige resultados da análise para a mudança e a branch de destino, a ativação ficou prevista para depois da primeira análise do CodeQL na `main`.

| Objetivo | Regra configurada | Justificativa |
| --- | --- | --- |
| Preservar o histórico | Bloquear exclusão e `force push` na branch padrão. | Manter os commits disponíveis para rastrear quando uma mudança entrou na `main`. |
| Controlar o acesso à `main` | Exigir PR sem exceções (`bypass`), com zero aprovações obrigatórias. | Evitar que um envio direto contorne a CI e permitir que o único mantenedor do laboratório faça o merge. |
| Prevenir regressões | Exigir o check `Testes da API` e a branch atualizada com a `main`. | Se a `main` mudar durante a revisão, os testes precisam considerar essas alterações antes do merge. |
| Priorizar alertas de segurança | Exigir [resultados do CodeQL](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/manage-your-configuration/set-merge-protection) com `Security alerts: High or higher` e `Alerts: None`. | Bloquear o merge diante de novos alertas de segurança de severidade alta ou crítica e manter os demais para triagem sem interromper a entrega. |

### Configuração no GitHub antes da ativação

| Branch de destino e restrições de alteração | Verificações obrigatórias e severidade dos alertas |
| --- | --- |
| [![Ruleset desativado, sem exceções, com restrições à exclusão e ao force push na main](imagens/protecao-main.png)](imagens/protecao-main.png) | [![Exigência de PR, checks e resultados do CodeQL com o limite High or higher](imagens/verificacoes-merge.png)](imagens/verificacoes-merge.png) |

## Triagem inicial do CodeQL

Para validar a implantação do SAST, AppSec conferiu o painel **Security and quality > Code scanning** após a [primeira análise da `main`](https://github.com/jotavioms/minidesk-appsec-lab/actions/runs/49611246100). Os três alertas abaixo se referem ao [`src/app.js`](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js) da versão legada. Como o PR #1 manteve esse arquivo intacto, os alertas ficaram fora do [resultado do PR](https://docs.github.com/en/code-security/concepts/code-scanning/code-scanning-alerts#about-alerts-in-pull-requests).

[![Painel do CodeQL na main com dois alertas de severidade alta e um de severidade média](imagens/alertas-codeql-main.png)](imagens/alertas-codeql-main.png)

| Alerta do CodeQL | Comportamento | Relação com a análise anterior | Confirmação e tratamento |
| --- | --- | --- | --- |
| [Missing CSRF middleware](https://codeql.github.com/codeql-query-help/javascript/js-missing-token-validation/) · Alta | O [cookie de sessão](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L31-L37) usa `SameSite=Strict`. O CodeQL não identificou proteção contra CSRF na API. | A [hipótese de abertura de chamado](mapeamento-appsec.md#hipóteses-de-ameaça) previa uma sessão associada à conta errada. Em um CSRF, a sessão pode estar correta e o titular desconhecer a solicitação. | **Proteção parcial.** Validar a origem das requisições de escrita, conforme a [OWASP](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#using-standard-headers-to-verify-origin). |
| [Missing rate limiting](https://codeql.github.com/codeql-query-help/javascript/js-missing-rate-limiting/) · Alta | A [rota de login](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L60-L75) verifica senhas de contas existentes com [`scryptSync`](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/db.js#L16-L19) sem limitar a frequência das requisições. | Durante os testes da Fase 3, AppSec já havia recomendado um [limite por conta](recomendacoes-appsec.md#mecanismos-de-segurança) contra ataques de dicionário. O CodeQL destacou o custo de processar logins repetidos. | **Confirmado na API.** Limitar requisições por IP e tentativas por conta. |
| [Clear text transmission of sensitive cookie](https://codeql.github.com/codeql-query-help/javascript/js-clear-text-cookie/) · Média | O [cookie de sessão](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L31-L37) não exige HTTPS para o envio. O ambiente local usa HTTP. | A [fronteira de confiança](mapeamento-appsec.md#fronteira-de-confiança) mostrava o trânsito do cookie, mas a análise não avaliou sua exposição no transporte. | **Ausência de `Secure` confirmada.** Exigir HTTPS em produção e ativar o atributo no cookie, conforme a [documentação do Express](https://expressjs.com/en/resources/middleware/session/#cookiesecure). |

## Remediação dos alertas

AppSec planejou um PR para cada correção. No [PR #3](https://github.com/jotavioms/minidesk-appsec-lab/pull/3), os 11 testes passaram após a implementação do rate limiting, mas o GitHub bloqueou o merge. O CodeQL classificou o [alerta de CSRF](imagens/alerta-csrf-pr.png) como novo nas alterações do PR, embora ele já constasse na triagem da `main`.

Diante do bloqueio, a equipe reuniu as três correções no mesmo PR e manteve um commit por implementação. A tabela mostra o total de testes e os alertas que permaneceram na análise local do CodeQL a cada entrega.

| Entrega | O que mudou | Testes aprovados | Alertas restantes |
| --- | --- | ---: | --- |
| Rate limiting | A API limita o login a 20 requisições por IP e três falhas por conta em janelas de um minuto. Ao exceder um dos limites, retorna `429`. | 11 | CSRF e cookie de sessão |
| Proteção contra CSRF | A API valida a origem das requisições de escrita, inclusive no login. Nas operações de escrita autenticadas, exige também o token CSRF da sessão. O logout sem token ou com token inválido retorna `403` e a sessão permanece ativa. | 16 | Cookie de sessão |
| Cookie de sessão | Em modo de produção, os testes confirmam a recusa de HTTP no frontend e na API e a emissão do cookie com `Secure` no login por HTTPS. O [ambiente local](aplicacao.md#execução-local) continua em HTTP. | 18 | Nenhum |

### Bloqueio e liberação do merge

| Após o rate limiting | Após a correção de CSRF |
| --- | --- |
| [![Testes aprovados e merge bloqueado pelo CodeQL por um alerta de severidade alta](imagens/merge-bloqueado-csrf.png)](imagens/merge-bloqueado-csrf.png) | [![Três checks aprovados e merge liberado após a correção de CSRF](imagens/merge-liberado-csrf.png)](imagens/merge-liberado-csrf.png) |

O alerta de CSRF bloqueou o merge pela severidade alta. Após a correção, restava o alerta do cookie, de severidade média e abaixo do limite de bloqueio. A equipe corrigiu o cookie e aguardou a aprovação dos [três checks](imagens/checks-remediacao.png) antes de integrar a mudança.

Após o merge, a nova análise da `main` encerrou os três alertas originais como corrigidos (`Closed as fixed`). Nenhum alerta ficou aberto no painel do CodeQL.

[![Code scanning da main com os três alertas originais encerrados como corrigidos e zero alertas abertos](imagens/alertas-corrigidos-main.png)](imagens/alertas-corrigidos-main.png)

## Limites das tentativas de login

A [recomendação inicial](recomendacoes-appsec.md#mecanismos-de-segurança) previa aumentar o tempo de espera a cada falha. Para simplificar a implementação, a [API](../src/auth.js) usa uma janela fixa de um minuto. Os limites de 20 requisições por IP e três falhas por conta são parâmetros de demonstração, sem calibração com dados de produção.

O [teste por conta](../test/api/api.test.js) mostra o custo dessa escolha. Após três falhas, até uma tentativa com a senha correta recebe `429` enquanto a janela estiver ativa. Terceiros podem prolongar essa [indisponibilidade](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#account-lockout) se provocarem novas falhas nas janelas seguintes. Já o limite por IP pode afetar várias pessoas que compartilham o mesmo endereço.

## Tempo de resposta do login

Na revisão final, AppSec identificou que a [autenticação](../src/auth.js) retorna o mesmo `401` e a mesma mensagem para conta inexistente e senha incorreta, mas só executa `scryptSync` quando encontra a conta. Essa diferença de processamento pode permitir a [enumeração de usuários](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#authentication-responses) pelo tempo de resposta. Como as contas de demonstração são públicas, a equipe manteve o comportamento e registrou o risco sem medir a diferença de tempo.
