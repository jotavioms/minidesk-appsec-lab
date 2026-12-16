# Recomendações de segurança para o MiniDesk

Com base na [análise da cobertura dos testes](mapeamento-appsec.md#análise-da-cobertura-dos-testes-existentes) da [versão `1.0.0` do MiniDesk](https://github.com/jotavioms/minidesk-appsec-lab/releases/tag/1.0.0), a equipe de AppSec elaborou as recomendações para o backlog de desenvolvimento. As prioridades abaixo orientam o tratamento das lacunas de cobertura e não representam uma classificação de risco das hipóteses de ameaça.

## Cobertura dos testes automatizados

| Prioridade sugerida | Lacuna observada | Recomendação |
| --- | --- | --- |
| Alta | **Listagem por proprietário.** O teste de listagem compara os dois `owner_id` entre si. Isoladamente, ele aceitaria as listas dos dois colaboradores trocadas. Uma regressão desse tipo exporia os chamados de uma conta à outra. | Conferir que a lista de cada colaborador contém o chamado esperado e que cada `owner_id` corresponde ao ID da conta autenticada. |
| Alta | **Encerramento por papel.** O teste cobre o administrador encerrando um chamado. Uma regressão que permitisse ao colaborador encerrar seu próprio chamado passaria despercebida. | Verificar que o colaborador recebe `403` e que seu chamado continua `aberto` após a tentativa. |
| Média | **Login com senha inválida.** O teste verifica a rejeição da senha. Falta verificar se o cliente permaneceu sem acesso à conta. | Após o `401` no login, consultar `/api/me` com o mesmo cliente, preservando os cookies, e verificar que a resposta também é `401`. |
| Média | **Edição após encerramento.** O teste verifica a resposta `409`. Falta verificar se o relato gravado foi preservado. | Comparar título, descrição e estado do chamado antes e depois da tentativa de edição. |
| Baixa | **Proprietário após edição permitida.** O teste já confere o `owner_id` na criação, e a [operação de edição](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/app.js#L49-L53) altera apenas título e descrição. Falta proteger esse comportamento contra uma mudança futura. | Após editar e reler o chamado, comparar o `owner_id` com o ID do proprietário original. |

## Mecanismos de segurança

Na versão avaliada, a edição de chamados não preserva o histórico das alterações. Quanto à integração de código, os arquivos do repositório não permitem confirmar se uma falha nos testes bloqueia a mudança.

| Mecanismo | Observação de AppSec | Recomendação |
| --- | --- | --- |
| Auditoria dos chamados | A edição sobrescreve o conteúdo anterior, e o [registro do chamado](https://github.com/jotavioms/minidesk-appsec-lab/blob/1.0.0/src/db.js#L31-L37) não guarda a conta responsável nem o momento de cada alteração. Isso impede reconstruir a sequência de mudanças em uma investigação. | Registrar cada edição e encerramento com o identificador do chamado, a conta responsável e o timestamp. Para os campos alterados, preservar os valores anteriores e novos. |
| Verificação dos testes na integração | O [repositório avaliado](https://github.com/jotavioms/minidesk-appsec-lab/tree/1.0.0) fornece `npm test`. Pelos arquivos versionados, ficou em aberto se uma falha nos testes bloqueia a integração. | Verificar a configuração de integração contínua em uso. Vincular a integração ao sucesso dos testes na versão submetida à revisão caso essa proteção ainda esteja ausente. |
| Limitação de tentativas de login | Durante a implementação do teste de senha inválida na Fase 3, a equipe de AppSec não identificou na API um limite para tentativas consecutivas de login. Isso facilita ataques de dicionário. | [Limitar as tentativas de login](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html#login-throttling) por conta, aumentando progressivamente o tempo de espera conforme o número de falhas em um intervalo definido. |

## Casos remanescentes a investigar

A listagem e a abertura de chamados dependem da identidade associada à sessão. Os testes com sessões legítimas verificam o comportamento para a conta autenticada. A hipótese de uma requisição ser associada à conta de outra pessoa continua em aberto.
