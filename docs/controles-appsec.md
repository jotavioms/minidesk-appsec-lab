# Controles de segurança do MiniDesk

## Cobertura dos testes da API

Com base nas [recomendações da Fase 2](recomendacoes-appsec.md#cobertura-dos-testes-automatizados), o time de AppSec incluiu nos [testes automatizados da API](../test/api.test.js) as cinco verificações abaixo.

| Regra de segurança | O que o teste verifica |
| --- | --- |
| Listagem por proprietário | Ana e Bruno recebem um chamado cada, com o `owner_id` correspondente ao `id` retornado por `/api/me` na respectiva sessão. |
| Encerramento por papel | Quando Ana, com o papel `colaborador`, tenta encerrar o próprio chamado, a API retorna `403` e o chamado continua `aberto` na consulta seguinte. |
| Login com senha inválida | Após o `401` no login, o mesmo cliente preserva eventuais cookies e também recebe `401` ao consultar `/api/me`. |
| Edição após encerramento | Após a recusa da edição (`409`), uma nova consulta confirma que o chamado continua `encerrado`, com o mesmo título e a mesma descrição do momento do encerramento. |
| Proprietário após edição permitida | Após editar e consultar o chamado, Ana vê o título atualizado e o mesmo `owner_id` da criação. |

## Integração contínua e análise estática

O GitHub Actions executa dois workflows quando um PR para a `main` é aberto, reaberto ou recebe novos commits. Com os testes e a análise estática em workflows separados, fica mais fácil identificar qual verificação falhou e conceder a cada uma somente as permissões necessárias.

| Workflow | Execução | Permissões |
| --- | --- | --- |
| [Testes da API](../.github/workflows/tests.yml) | Usa a versão do Node.js indicada no [package.json](../package.json), instala as dependências com `npm ci` e executa `npm test`. Como cada teste inicia a API com um banco SQLite em memória, o workflow dispensa o `npm run init-db`. | `contents: read` |
| [CodeQL](../.github/workflows/codeql.yml) | Analisa o JavaScript sem compilação e publica os resultados no GitHub Code Scanning. Também roda a cada `push` na `main` para manter uma referência de comparação para os próximos PRs. | `contents: read` e `security-events: write` |

### Escolha do CodeQL

Entre o [CodeQL](https://github.com/github/codeql-action) e o Semgrep, AppSec escolheu o CodeQL pela integração nativa com o GitHub, que permite fazer a triagem dos alertas no próprio PR. Para versionar o workflow junto com o código, o time optou pela configuração avançada em YAML e manteve as [consultas padrão](https://docs.github.com/en/code-security/concepts/code-scanning/codeql/codeql-query-suites) para priorizar a precisão dos alertas.

## Resultados dos checks

Os dois workflows geraram três verificações na aba [Checks do PR #1](https://github.com/jotavioms/minidesk-appsec-lab/pull/1/checks).

- O job **Testes da API** executou os nove testes sem falhas.
- O job **Análise estática de segurança** publicou os resultados do CodeQL no GitHub Code Scanning.
- O check **CodeQL** não apontou novos alertas nas alterações do PR.

## Critérios para integrar mudanças à `main`

Os critérios de bloqueio do merge (*security gate*) foram configurados diretamente no GitHub, no conjunto de regras **Proteção da main** (Ruleset). Como o GitHub [exige resultados da análise para a mudança e a branch de destino](https://docs.github.com/en/rest/repos/rules#update-a-repository-ruleset), a ativação ficou prevista para depois da primeira análise do CodeQL na `main`.

| Objetivo | Regra configurada | Justificativa |
| --- | --- | --- |
| Preservar o histórico | Bloquear exclusão e `force push` na branch padrão. | Manter os commits disponíveis para rastrear quando uma mudança entrou na `main`. |
| Controlar o acesso à `main` | Exigir PR sem exceções (`bypass`), com zero aprovações obrigatórias. | Evitar que um envio direto contorne a CI e permitir que o único mantenedor do laboratório faça o merge. |
| Prevenir regressões | Exigir o check `Testes da API` e a branch atualizada com a `main`. | Se a `main` mudar durante a revisão, os testes precisam considerar essas alterações antes do merge. |
| Priorizar alertas de segurança | [Exigir resultados do CodeQL](https://docs.github.com/en/code-security/how-tos/find-and-fix-code-vulnerabilities/manage-your-configuration/set-merge-protection) com `Security alerts: High or higher` e `Alerts: None`. | Bloquear o merge diante de novos alertas de segurança de severidade alta ou crítica e manter os demais para triagem sem interromper a entrega. |

### Configuração no GitHub antes da ativação

| Branch de destino e restrições de alteração | Verificações obrigatórias e severidade dos alertas |
| --- | --- |
| [![Ruleset desativado, sem exceções, com restrições à exclusão e ao force push na main](imagens/protecao-main.png)](imagens/protecao-main.png) | [![Exigência de PR, checks e resultados do CodeQL com o limite High or higher](imagens/verificacoes-merge.png)](imagens/verificacoes-merge.png) |

## Próximos passos

- Na Fase 4, verificar no PR de refatoração se uma falha nos testes bloqueia o merge e se a correção libera a integração.
- Manter no backlog as recomendações de [auditoria dos chamados e limitação de tentativas de login](recomendacoes-appsec.md#mecanismos-de-segurança).
